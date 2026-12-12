import { http, HttpResponse, delay } from 'msw';
import { createToken } from '../domain/token.js';
import { AVATARS, MAX_NICKNAME_LENGTH } from '../domain/account.js';
import { normalizeDishRecipe } from '../domain/dishRecipe.js';
import {
  completeSharedOrder,
  findOrderShare,
  pendingGuestItems,
  saveOrderShare,
  sharedOrderData,
  submitSharedOrder,
  validGuestId,
} from '../domain/orderShares.js';
import {
  MEALS,
  UNCATEGORIZED,
  validDate,
  setQuantity,
  saveMeal,
  mealItems,
} from '../domain/planner.js';
import {
  INGREDIENT_GROUPS,
  ingredientName,
  ingredientKey,
  setPantry,
  addToShopping,
  importIngredients,
} from '../domain/ingredients.js';

class ValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function validateCategory(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 16) throw new ValidationError('请填写分类名称（最多 16 个字）');
  return name;
}
function validateDish(body) {
  if (!body || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 40)
    throw new ValidationError('请填写菜品名称（最多 40 个字）');
  const category = validateCategory(body.category);
  if (!Number.isSafeInteger(body.price) || body.price < 0 || body.price > 9999999)
    throw new ValidationError('菜品价格不正确');
  if (
    !Array.isArray(body.ingredients) ||
    !body.ingredients.length ||
    body.ingredients.length > 50 ||
    body.ingredients.some((i) => typeof i !== 'string' || !i.trim() || i.length > 80)
  )
    throw new ValidationError('请填写具体配料，每项不超过 80 个字');
  const image = body.image || '';
  if (
    typeof image !== 'string' ||
    image.length > 1500000 ||
    (image &&
      !/^(https:\/\/|data:image\/(jpeg|png|webp);base64,|\/assets\/dishes\/[a-z0-9-]+\.jpg$)/.test(
        image,
      ))
  )
    throw new ValidationError('图片格式不正确或过大');
  if (body.description && (typeof body.description !== 'string' || body.description.length > 160))
    throw new ValidationError('菜品介绍最多 160 个字');
  const recipe = normalizeDishRecipe(body.recipe);
  return {
    name: body.name.trim(),
    category,
    price: body.price,
    ingredients: body.ingredients.map((i) => i.trim()),
    image,
    description: body.description || '',
    tag: '',
    ...(recipe !== undefined && { recipe }),
  };
}
function validateMeal(params) {
  if (!validDate(params.date) || !MEALS.some((m) => m.id === params.meal))
    throw new ValidationError('日期或餐次不正确');
}
function validateIngredient(value) {
  const name = typeof value === 'string' ? ingredientName(value) : '';
  if (!name || name.length > 80) throw new ValidationError('请填写食材名称（最多 80 个字）');
  return name;
}
const plannerData = (state) => ({ plans: state.plans, drafts: state.drafts });
const menuData = ({ categories, dishes }) => ({ categories, dishes });
function changeCategory(state, operation) {
  const { type } = operation ?? {};
  const name = validateCategory(operation?.name);
  const { categories, dishes } = state;
  const index = categories.indexOf(name);
  if (type === 'add') {
    if (index !== -1) throw new ValidationError('分类名称已存在', 409);
    categories.push(name);
    return;
  }
  if (index === -1) throw new ValidationError('该分类已不存在', 404);
  switch (type) {
    case 'rename': {
      const target = validateCategory(operation.target);
      if (target === name) return;
      if (categories.includes(target)) throw new ValidationError('分类名称已存在', 409);
      categories[index] = target;
      for (const dish of dishes) if (dish.category === name) dish.category = target;
      break;
    }
    case 'move': {
      const { offset } = operation;
      if (offset !== -1 && offset !== 1) throw new ValidationError('排序方向不正确');
      const position = index + offset;
      if (position >= 0 && position < categories.length) {
        categories[index] = categories[position];
        categories[position] = name;
      }
      break;
    }
    case 'remove': {
      const assigned = dishes.filter((dish) => dish.category === name);
      if (assigned.length) {
        const target = validateCategory(operation.target ?? UNCATEGORIZED);
        if (target === name || (target !== UNCATEGORIZED && !categories.includes(target))) {
          throw new ValidationError('请选择仍存在的分类来接收这些菜品', 409);
        }
        if (!categories.includes(target)) categories.push(target);
        for (const dish of assigned) dish.category = target;
      }
      categories.splice(index, 1);
      break;
    }
    default:
      throw new ValidationError('不支持的分类操作');
  }
}
export function createHandlers({
  repository,
  readAccount,
  saveAccount,
  credentials,
  latency = 0,
  onShareChanged = () => {},
}) {
  function changeShare(callback) {
    const result = repository.mutate(callback);
    onShareChanged();
    return result;
  }

  function activeAccount(request) {
    const account = readAccount();
    return account.token && request.headers.get('Authorization') === `Bearer ${account.token}`
      ? account
      : null;
  }

  function requireAccount(request) {
    const account = activeAccount(request);
    if (!account) throw new ValidationError('请先登录后再修改数据', 401);
    return account;
  }

  function shareViewer(request) {
    const guestId = request.headers.get('X-Twinkle-Guest');
    return { owner: !!activeAccount(request), guestId: validGuestId(guestId) ? guestId : null };
  }

  const handle =
    (fn, { publicWrite = false } = {}) =>
    async (context) => {
      if (latency) await delay(latency);
      try {
        const account =
          context.request.method !== 'GET' && !publicWrite
            ? requireAccount(context.request)
            : undefined;
        return HttpResponse.json({ data: await fn(context, account) });
      } catch (error) {
        return HttpResponse.json(
          { message: error.message || '服务暂时不可用' },
          { status: error.status || 500 },
        );
      }
    };
  return [
    http.get(
      '*/api/shared-orders',
      handle(({ request }) => {
        requireAccount(request);
        const query = new URL(request.url).searchParams;
        return findOrderShare(repository.read(), query.get('date'), query.get('meal'));
      }),
    ),
    http.post(
      '*/api/shared-orders',
      handle(async ({ request }) => {
        const input = (await request.json()) ?? {};
        return changeShare((state) => saveOrderShare(state, input));
      }),
    ),
    http.get(
      '*/api/shared-orders/:token',
      handle(({ params, request }) =>
        sharedOrderData(repository.read(), params.token, shareViewer(request)),
      ),
    ),
    http.post(
      '*/api/shared-orders/:token',
      handle(
        async ({ params, request }) => {
          const input = (await request.json()) ?? {};
          return repository.mutate((state) =>
            submitSharedOrder(state, params.token, shareViewer(request), input),
          );
        },
        { publicWrite: true },
      ),
    ),
    http.post(
      '*/api/shared-orders/:token/complete',
      handle(({ params }) => changeShare((state) => completeSharedOrder(state, params.token))),
    ),
    http.get(
      '*/api/account',
      handle(({ request }) => requireAccount(request).profile),
    ),
    http.post(
      '*/api/account/login',
      handle(
        async ({ request }) => {
          const { username, password } = (await request.json()) ?? {};
          if (username !== credentials.username || password !== credentials.password) {
            throw new ValidationError('账号或密码不正确', 401);
          }
          const account = readAccount();
          if (!account.token) {
            account.token = createToken();
            saveAccount(account);
          }
          return account;
        },
        { publicWrite: true },
      ),
    ),
    http.patch(
      '*/api/account',
      handle(async ({ request }) => {
        const { nickname, avatar } = (await request.json()) ?? {};
        const name = typeof nickname === 'string' ? nickname.trim() : '';
        if (!name || name.length > MAX_NICKNAME_LENGTH) {
          throw new ValidationError(`昵称需填写 1 至 ${MAX_NICKNAME_LENGTH} 个字`);
        }
        if (!AVATARS.some(({ id }) => id === avatar))
          throw new ValidationError('请选择一个备选头像');
        const account = requireAccount(request);
        account.profile = { nickname: name, avatar };
        saveAccount(account);
        return account.profile;
      }),
    ),
    http.post(
      '*/api/account/logout',
      handle((_, account) => {
        saveAccount({ ...account, token: '' });
        return null;
      }),
    ),
    http.get(
      '*/api/ingredients',
      handle(() => repository.read().ingredients),
    ),
    http.put(
      '*/api/ingredients/pantry',
      handle(async ({ request }) => {
        const { name: value, category, present } = await request.json();
        const name = validateIngredient(value);
        if (
          !INGREDIENT_GROUPS.some((group) => group.name === category) ||
          typeof present !== 'boolean'
        ) {
          throw new ValidationError('食材分类或状态不正确');
        }
        return repository.mutate(({ ingredients }) => {
          ingredients.pantry = setPantry(ingredients.pantry, name, category, present);
          if (present) {
            const key = ingredientKey(name);
            ingredients.shopping = ingredients.shopping.filter(
              (item) => item.checked || ingredientKey(item.name) !== key,
            );
          }
          return ingredients;
        });
      }),
    ),
    http.post(
      '*/api/ingredients/shopping',
      handle(async ({ request }) => {
        const name = validateIngredient((await request.json()).name);
        return repository.mutate(({ ingredients }) => {
          addToShopping(ingredients.shopping, name);
          return ingredients;
        });
      }),
    ),
    http.patch(
      '*/api/ingredients/shopping',
      handle(async ({ request }) => {
        const { name: value, checked } = await request.json();
        const key = ingredientKey(validateIngredient(value));
        if (typeof checked !== 'boolean') throw new ValidationError('清单状态不正确');
        return repository.mutate(({ ingredients }) => {
          const item = ingredients.shopping.find((item) => ingredientKey(item.name) === key);
          if (item) item.checked = checked;
          return ingredients;
        });
      }),
    ),
    http.delete(
      '*/api/ingredients/shopping',
      handle(async ({ request }) => {
        const key = ingredientKey(validateIngredient((await request.json()).name));
        return repository.mutate(({ ingredients }) => {
          ingredients.shopping = ingredients.shopping.filter(
            (item) => ingredientKey(item.name) !== key,
          );
          return ingredients;
        });
      }),
    ),
    http.post(
      '*/api/ingredients/shopping/import',
      handle(async ({ request }) => {
        const { date, meal, selected } = await request.json();
        if (!validDate(date) || (meal !== 'all' && !MEALS.some((item) => item.id === meal))) {
          throw new ValidationError('日期或餐次不正确');
        }
        if (selected !== undefined && !Array.isArray(selected)) {
          throw new ValidationError('配料选择不正确');
        }
        const names = selected?.map(validateIngredient);
        return repository.mutate((state) => {
          const importResult = importIngredients(state, date, meal, names);
          return { ...state.ingredients, importResult };
        });
      }),
    ),
    http.delete(
      '*/api/ingredients/shopping/pending',
      handle(() =>
        repository.mutate(({ ingredients }) => {
          ingredients.shopping = ingredients.shopping.filter((item) => item.checked);
          return ingredients;
        }),
      ),
    ),
    http.get(
      '*/api/menu',
      handle(() => menuData(repository.read())),
    ),
    http.patch(
      '*/api/menu/categories',
      handle(async ({ request }) => {
        const operation = await request.json();
        return repository.mutate((state) => {
          changeCategory(state, operation);
          return menuData(state);
        });
      }),
    ),
    http.get(
      '*/api/dishes',
      handle(() => repository.read().dishes),
    ),
    http.post(
      '*/api/dishes',
      handle(async ({ request }) => {
        const dish = { ...validateDish(await request.json()), id: crypto.randomUUID() };
        return repository.mutate((state) => {
          state.dishes.unshift(dish);
          return dish;
        });
      }),
    ),
    http.put(
      '*/api/dishes/:id',
      handle(async ({ request, params }) => {
        const dish = { ...validateDish(await request.json()), id: params.id };
        return repository.mutate((state) => {
          const index = state.dishes.findIndex((d) => d.id === params.id);
          if (index < 0) throw new ValidationError('菜品已被移除', 404);
          state.dishes[index] = { ...state.dishes[index], ...dish };
          return state.dishes[index];
        });
      }),
    ),
    http.delete(
      '*/api/dishes/:id',
      handle(({ params }) =>
        repository.mutate((state) => {
          state.dishes = state.dishes.filter((d) => d.id !== params.id);
          return { id: params.id };
        }),
      ),
    ),
    http.get(
      '*/api/planner',
      handle(() => plannerData(repository.read())),
    ),
    http.patch(
      '*/api/planner/:date/:meal/draft',
      handle(async ({ params, request }) => {
        validateMeal(params);
        const { dishId, delta } = await request.json();
        if (typeof dishId !== 'string' || ![1, -1].includes(delta))
          throw new ValidationError('菜品份数不正确');
        return repository.mutate((state) => {
          const own = mealItems(state, params.date, params.meal).find((d) => d.id === dishId);
          const guests = pendingGuestItems(state, params.date, params.meal).filter(
            (d) => d.id === dishId,
          );
          const dish = own || state.dishes.find((d) => d.id === dishId);
          if (!dish) throw new ValidationError('菜单中没有这道菜了', 404);
          const guestQuantity = guests.reduce((sum, item) => sum + item.qty, 0);
          if (delta > 0 && (own?.qty ?? 0) + guestQuantity >= 99)
            throw new ValidationError(`餐袋内${dish.name}最多可有 99 份，请调整数量`, 409);
          setQuantity(
            state,
            params.date,
            params.meal,
            { ...dish, price: guests[0]?.price ?? dish.price },
            delta,
          );
          return plannerData(state);
        });
      }),
    ),
    http.delete(
      '*/api/planner/:date/:meal/draft',
      handle(({ params }) => {
        validateMeal(params);
        return repository.mutate((state) => {
          state.drafts[params.date] ??= {};
          state.drafts[params.date][params.meal] = [];
          return plannerData(state);
        });
      }),
    ),
    http.put(
      '*/api/planner/:date/:meal',
      handle(({ params }) => {
        validateMeal(params);
        return repository.mutate((state) => {
          const sharing = findOrderShare(state, params.date, params.meal);
          if (sharing && sharing.completedAt === null)
            throw new ValidationError('请先截止点餐，再保存这餐菜单', 409);
          saveMeal(state, params.date, params.meal);
          return plannerData(state);
        });
      }),
    ),
    http.delete(
      '*/api/planner/:date/:meal/items/:dishId',
      handle(({ params }) => {
        validateMeal(params);
        return repository.mutate((state) => {
          const plan = state.plans[params.date]?.[params.meal];
          if (plan) {
            plan.items = plan.items.filter((item) => item.id !== params.dishId);
            if (!plan.items.length) delete state.plans[params.date][params.meal];
            if (!Object.keys(state.plans[params.date]).length) delete state.plans[params.date];
          }
          if (state.drafts[params.date]?.[params.meal])
            state.drafts[params.date][params.meal] = state.drafts[params.date][params.meal].filter(
              (item) => item.id !== params.dishId,
            );
          return plannerData(state);
        });
      }),
    ),
  ];
}
