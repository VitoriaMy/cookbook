export const RECIPE_SECTION_LIMIT = 6000;
export const RECIPE_TEXT_LIMIT = 12000;

const cleanText = (text) => text.replace(/\r\n?/g, '\n').trim();
const fits = (value, limit) => typeof value === 'string' && value.length <= limit;
const materialsHeading = /^(用料|材料|食材|配料|所需食材)$/;
const sectionHeading =
  /^(?:#{1,6}\s+)?(?:\*\*)?(用料|材料|食材|配料|所需食材|做法|步骤|制作步骤|制作方法|烹饪步骤)(?:\*\*)?(?:\s*[：:](?:\*\*)?\s*(.*))?$/;

export function normalizeDishRecipe(recipe) {
  if (recipe == null) return recipe;
  if (
    recipe.format === 'structured' &&
    fits(recipe.ingredients, RECIPE_SECTION_LIMIT) &&
    fits(recipe.method, RECIPE_SECTION_LIMIT)
  ) {
    const ingredients = cleanText(recipe.ingredients);
    const method = cleanText(recipe.method);
    return ingredients || method ? { format: 'structured', ingredients, method } : null;
  }
  if (recipe.format === 'text' && fits(recipe.text, RECIPE_TEXT_LIMIT)) {
    const text = cleanText(recipe.text);
    return text ? { format: 'text', text } : null;
  }
  throw Object.assign(new Error('菜谱格式不正确或超过字数限制'), { status: 400 });
}

export function displayDishRecipe(recipe) {
  if (!recipe) return [];
  if (recipe.format === 'structured') {
    return [
      { title: '用料', text: recipe.ingredients },
      { title: '做法', text: recipe.method },
    ].filter(({ text }) => text);
  }
  if (recipe.format !== 'text' || typeof recipe.text !== 'string') return [];

  const blocks = [{ title: '', lines: [] }];
  for (const line of recipe.text.split('\n')) {
    const heading = line.trim().match(sectionHeading);
    if (heading) {
      const [, label, body] = heading;
      blocks.push({
        title: materialsHeading.test(label) ? '用料' : '做法',
        lines: body ? [body] : [],
      });
    } else {
      blocks.at(-1).lines.push(line);
    }
  }
  if (
    !blocks.some(({ title }) => title === '用料') ||
    !blocks.some(({ title }) => title === '做法')
  ) {
    return [{ title: '', text: recipe.text }];
  }
  return blocks
    .map(({ title, lines }) => ({ title, text: lines.join('\n').trim() }))
    .filter(({ text }) => text);
}
