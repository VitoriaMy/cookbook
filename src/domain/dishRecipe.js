export const RECIPE_SECTION_LIMIT = 6000;
export const RECIPE_TEXT_LIMIT = 12000;

const cleanText = (text) => text.replace(/\r\n?/g, '\n').trim();
const fits = (value, limit) => typeof value === 'string' && value.length <= limit;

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
