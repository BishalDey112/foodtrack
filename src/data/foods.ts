import type { Food, FoodCategory, FoodReference, NutritionPer100g } from '../types/food'

const ifct: FoodReference = {
  name: 'Indian Food Composition Tables (ICMR-NIN, 2017)',
  url: 'https://nin.res.in/ebooks/IFCT2017_16122024.pdf',
  note: 'Used as a regional reference for comparable Indian ingredients; the cooked dish value is still an estimate.',
}

const usda: FoodReference = {
  name: 'USDA FoodData Central',
  url: 'https://fdc.nal.usda.gov/',
  note: 'Reference for comparable plain foods. Brand, variety, and cooking method can change the result.',
}

const recipeEstimate: FoodReference = {
  name: 'Representative home-recipe estimate',
  url: 'https://nin.res.in/ebooks/IFCT2017_16122024.pdf',
  note: 'Approximation informed by common ingredient composition in IFCT 2017. Recipe, oil, coconut, sugar, and portion differences can change values substantially; not a laboratory analysis.',
}

function food(
  id: string,
  name: string,
  category: FoodCategory,
  preparationMethod: string,
  nutrition: NutritionPer100g,
  serving: number,
  alternativeNames: string[] = [],
  options: { bengaliName?: string; reference?: FoodReference } = {},
): Food {
  return {
    id,
    name,
    ...(options.bengaliName ? { bengaliName: options.bengaliName } : {}),
    alternativeNames,
    category,
    preparationMethod,
    nutritionPer100g: nutrition,
    defaultServing: { label: `${serving} g serving`, grams: serving },
    nutritionReference: options.reference ?? recipeEstimate,
    isEstimate: true,
    origin: 'catalog',
  }
}

const regional: Food[] = [
  food('bhaat', 'Bhaat (cooked rice)', 'Bengali', 'Steamed white rice, no added oil.', { caloriesKcal: 130, proteinG: 2.7, carbohydratesG: 28.2, fatG: 0.3 }, 160, ['bhaat', 'cooked rice', 'steamed rice'], { bengaliName: 'ভাত', reference: usda }),
  food('macher-jhol', 'Macher Jhol', 'Bengali', 'Light fish curry with vegetables; oil and fish cut vary.', { caloriesKcal: 105, proteinG: 10, carbohydratesG: 5, fatG: 5 }, 200, ['fish curry', 'machher jhol'], { bengaliName: 'মাছের ঝোল' }),
  food('aloo-posto', 'Aloo Posto', 'Bengali', 'Potato cooked with poppy-seed paste; oil and paste ratio vary.', { caloriesKcal: 165, proteinG: 4, carbohydratesG: 17, fatG: 9 }, 150, ['potato posto'], { bengaliName: 'আলু পোস্ত' }),
  food('shukto', 'Shukto', 'Bengali', 'Mixed vegetable stew; milk, bitter gourd and tempering vary.', { caloriesKcal: 85, proteinG: 2, carbohydratesG: 10, fatG: 4 }, 180, ['shukta', 'bengali mixed vegetable stew'], { bengaliName: 'শুক্তো' }),
  food('luchi', 'Luchi', 'Bengali', 'Refined-flour bread, deep fried; oil absorption varies.', { caloriesKcal: 330, proteinG: 7, carbohydratesG: 44, fatG: 14 }, 35, ['luchi bread'], { bengaliName: 'লুচি' }),
  food('khichuri', 'Khichuri', 'Bengali', 'Rice and lentils cooked together; ghee and vegetable amounts vary.', { caloriesKcal: 125, proteinG: 4, carbohydratesG: 20, fatG: 3 }, 200, ['khichdi', 'bhoger khichuri'], { bengaliName: 'খিচুড়ি' }),
  food('panta-bhat', 'Panta Bhat', 'Bengali', 'Water-soaked cooked rice; accompaniments are not included.', { caloriesKcal: 80, proteinG: 2, carbohydratesG: 17, fatG: 0.3 }, 200, ['fermented rice', 'water-soaked rice'], { bengaliName: 'পান্তা ভাত' }),
  food('chingri-malai', 'Chingri Malai Curry', 'Bengali', 'Prawns in a coconut-milk curry; coconut and oil vary.', { caloriesKcal: 175, proteinG: 13, carbohydratesG: 5, fatG: 12 }, 180, ['chingri malaikari', 'prawn malai curry'], { bengaliName: 'চিংড়ি মালাইকারি' }),
  food('egg-curry', 'Egg Curry', 'Bengali', 'Egg in onion and tomato gravy; gravy oil varies.', { caloriesKcal: 145, proteinG: 9, carbohydratesG: 5, fatG: 10 }, 180, ['dim curry', 'dimer jhol'], { bengaliName: 'ডিমের ঝোল' }),
  food('fish-fry', 'Fish Fry', 'Bengali', 'Spiced, coated fish shallow or deep fried; coating and oil vary.', { caloriesKcal: 230, proteinG: 19, carbohydratesG: 9, fatG: 13 }, 100, ['bengali fish fry'], { bengaliName: 'মাছ ভাজা' }),
  food('mishti-doi', 'Mishti Doi', 'Sweets', 'Sweetened fermented yogurt; milk fat and sugar vary.', { caloriesKcal: 150, proteinG: 4, carbohydratesG: 23, fatG: 4 }, 100, ['sweet yogurt', 'meetha dahi'], { bengaliName: 'মিষ্টি দই' }),
  food('rasgulla', 'Rasgulla', 'Sweets', 'Chhena dumpling in syrup; syrup absorption varies.', { caloriesKcal: 180, proteinG: 4, carbohydratesG: 38, fatG: 2 }, 50, ['roshogolla', 'rosogolla'], { bengaliName: 'রসগোল্লা' }),
  food('sandesh', 'Sandesh', 'Sweets', 'Chhena sweet; sugar and recipe style vary.', { caloriesKcal: 250, proteinG: 8, carbohydratesG: 35, fatG: 9 }, 40, ['shondesh'], { bengaliName: 'সন্দেশ' }),
  food('begun-bhaja', 'Begun Bhaja', 'Bengali', 'Sliced eggplant pan-fried; absorbed oil varies.', { caloriesKcal: 155, proteinG: 2, carbohydratesG: 10, fatG: 12 }, 100, ['fried eggplant', 'begun bhaja'], { bengaliName: 'বেগুন ভাজা' }),
  food('bengali-dal', 'Bengali Dal', 'Bengali', 'Cooked lentil dal with tempering; lentil and oil proportions vary.', { caloriesKcal: 115, proteinG: 7, carbohydratesG: 17, fatG: 2 }, 180, ['mushur dal', 'masoor dal'], { bengaliName: 'ডাল' }),
  food('aloo-bhaja', 'Aloo Bhaja', 'Bengali', 'Potato slices fried in oil; oil uptake varies.', { caloriesKcal: 220, proteinG: 3, carbohydratesG: 30, fatG: 10 }, 100, ['fried potato'], { bengaliName: 'আলু ভাজা' }),
  food('cholar-dal', 'Cholar Dal', 'Bengali', 'Bengal gram dal with spices; coconut and tempering vary.', { caloriesKcal: 155, proteinG: 8, carbohydratesG: 23, fatG: 4 }, 180, ['chana dal bengali'], { bengaliName: 'ছোলার ডাল' }),
  food('mochar-ghonto', 'Mochar Ghonto', 'Bengali', 'Banana blossom cooked with potato and spices; additions vary.', { caloriesKcal: 105, proteinG: 3, carbohydratesG: 14, fatG: 4 }, 150, ['banana blossom curry'], { bengaliName: 'মোচার ঘণ্ট' }),
  food('dhokar-dalna', 'Dhokar Dalna', 'Bengali', 'Lentil cakes in gravy; frying and gravy oil vary.', { caloriesKcal: 160, proteinG: 7, carbohydratesG: 15, fatG: 8 }, 180, ['dhoka dalna'], { bengaliName: 'ধোকার ডালনা' }),
  food('kosha-mangsho', 'Kosha Mangsho', 'Bengali', 'Slow-cooked mutton curry; cut and cooking oil vary.', { caloriesKcal: 230, proteinG: 17, carbohydratesG: 5, fatG: 16 }, 180, ['kosha mangsho', 'bengali mutton curry'], { bengaliName: 'কষা মাংস' }),
  food('rui-curry', 'Rui Fish Curry', 'Fish and Seafood', 'Rohu fish in a light gravy; fish cut and oil vary.', { caloriesKcal: 125, proteinG: 15, carbohydratesG: 3, fatG: 6 }, 150, ['rohu curry', 'rui macher jhol'], { bengaliName: 'রুই মাছের ঝোল' }),
  food('ilish-bhapa', 'Ilish Bhapa', 'Fish and Seafood', 'Hilsa steamed with mustard; fish fat and mustard paste vary.', { caloriesKcal: 255, proteinG: 18, carbohydratesG: 2, fatG: 20 }, 120, ['steamed hilsa', 'bhapa ilish'], { bengaliName: 'ইলিশ ভাপা' }),
]

const indian: Food[] = [
  food('roti', 'Roti', 'Indian', 'Whole-wheat flatbread cooked on a dry griddle.', { caloriesKcal: 297, proteinG: 10, carbohydratesG: 56, fatG: 3 }, 40, ['chapati', 'phulka'], { reference: ifct }),
  food('chapati', 'Chapati', 'Indian', 'Whole-wheat flatbread; added ghee is not included.', { caloriesKcal: 297, proteinG: 10, carbohydratesG: 56, fatG: 3 }, 40, ['roti', 'phulka'], { reference: ifct }),
  food('paratha', 'Paratha', 'Indian', 'Layered wheat flatbread cooked with oil or ghee.', { caloriesKcal: 320, proteinG: 8, carbohydratesG: 43, fatG: 13 }, 70, ['plain paratha'], { reference: ifct }),
  food('idli', 'Idli', 'Indian', 'Steamed fermented rice and lentil cake.', { caloriesKcal: 60, proteinG: 2, carbohydratesG: 12, fatG: 0.5 }, 40, ['rice idli'], { reference: ifct }),
  food('dosa', 'Dosa', 'Indian', 'Fermented rice and lentil crepe cooked with a little oil.', { caloriesKcal: 165, proteinG: 4, carbohydratesG: 27, fatG: 4 }, 100, ['plain dosa'], { reference: ifct }),
  food('samosa', 'Samosa', 'Snacks', 'Potato-filled pastry, deep fried; size and oil vary.', { caloriesKcal: 300, proteinG: 6, carbohydratesG: 32, fatG: 17 }, 100, ['aloo samosa'], { reference: ifct }),
  food('paneer-butter-masala', 'Paneer Butter Masala', 'Indian', 'Paneer in tomato, cream and butter gravy; recipe varies.', { caloriesKcal: 240, proteinG: 10, carbohydratesG: 9, fatG: 18 }, 200, ['paneer makhani'], { reference: ifct }),
  food('chicken-curry', 'Chicken Curry', 'Indian', 'Chicken in spiced gravy; cut and oil vary.', { caloriesKcal: 165, proteinG: 17, carbohydratesG: 4, fatG: 9 }, 200, ['murgh curry'], { reference: ifct }),
  food('dal-tadka', 'Dal Tadka', 'Indian', 'Cooked lentils finished with a spiced oil tempering.', { caloriesKcal: 135, proteinG: 7, carbohydratesG: 17, fatG: 4 }, 180, ['tadka dal'], { reference: ifct }),
  food('rajma', 'Rajma', 'Indian', 'Kidney beans in gravy; oil and serving gravy vary.', { caloriesKcal: 125, proteinG: 8, carbohydratesG: 19, fatG: 2 }, 180, ['rajma masala', 'kidney bean curry'], { reference: ifct }),
  food('chole', 'Chole', 'Indian', 'Chickpeas in spiced gravy; oil and gravy vary.', { caloriesKcal: 155, proteinG: 8, carbohydratesG: 21, fatG: 5 }, 180, ['chana masala', 'chickpea curry'], { reference: ifct }),
  food('biryani', 'Biryani', 'Indian', 'Layered rice dish; meat, oil and recipe vary.', { caloriesKcal: 180, proteinG: 8, carbohydratesG: 24, fatG: 6 }, 250, ['chicken biryani'], { reference: ifct }),
  food('poha', 'Poha', 'Indian', 'Flattened rice cooked with vegetables and tempering.', { caloriesKcal: 135, proteinG: 3, carbohydratesG: 23, fatG: 4 }, 180, ['flattened rice'], { reference: ifct }),
  food('upma', 'Upma', 'Indian', 'Semolina cooked with vegetables and tempering.', { caloriesKcal: 145, proteinG: 4, carbohydratesG: 23, fatG: 4 }, 180, ['rava upma', 'suji upma'], { reference: ifct }),
  food('puri', 'Puri', 'Indian', 'Wheat dough bread, deep fried; oil absorption varies.', { caloriesKcal: 310, proteinG: 7, carbohydratesG: 43, fatG: 12 }, 35, ['poori'], { reference: ifct }),
  food('pav-bhaji', 'Pav Bhaji', 'Indian', 'Spiced mashed vegetables with bread; butter varies.', { caloriesKcal: 155, proteinG: 4, carbohydratesG: 22, fatG: 6 }, 250, ['bhaji pav'], { reference: ifct }),
  food('dhokla', 'Dhokla', 'Indian', 'Steamed fermented gram-flour cake with tempering.', { caloriesKcal: 160, proteinG: 8, carbohydratesG: 22, fatG: 4 }, 100, ['khaman dhokla'], { reference: ifct }),
  food('uttapam', 'Uttapam', 'Indian', 'Thick fermented rice and lentil pancake with toppings.', { caloriesKcal: 165, proteinG: 5, carbohydratesG: 26, fatG: 4 }, 150, ['uthappam'], { reference: ifct }),
]

const common: Food[] = [
  food('boiled-egg', 'Boiled Egg', 'Eggs', 'Whole hard-boiled egg.', { caloriesKcal: 155, proteinG: 12.6, carbohydratesG: 1.1, fatG: 10.6 }, 50, ['hard-boiled egg'], { reference: usda }),
  food('fried-egg', 'Fried Egg', 'Eggs', 'Whole egg fried in a small amount of oil.', { caloriesKcal: 196, proteinG: 13.6, carbohydratesG: 0.8, fatG: 15 }, 50, ['anda fry'], { reference: usda }),
  food('milk', 'Milk', 'Dairy', 'Plain whole cow milk; fat content varies by product.', { caloriesKcal: 61, proteinG: 3.2, carbohydratesG: 4.8, fatG: 3.3 }, 240, ['whole milk', 'doodh'], { reference: usda }),
  food('curd', 'Curd', 'Dairy', 'Plain whole-milk yogurt, unsweetened.', { caloriesKcal: 61, proteinG: 3.5, carbohydratesG: 4.7, fatG: 3.3 }, 150, ['yogurt', 'dahi'], { bengaliName: 'দই', reference: ifct }),
  food('banana', 'Banana', 'Fruits', 'Raw edible banana.', { caloriesKcal: 89, proteinG: 1.1, carbohydratesG: 22.8, fatG: 0.3 }, 118, ['kela'], { reference: usda }),
  food('apple', 'Apple', 'Fruits', 'Raw apple with skin.', { caloriesKcal: 52, proteinG: 0.3, carbohydratesG: 13.8, fatG: 0.2 }, 180, [], { reference: usda }),
  food('orange', 'Orange', 'Fruits', 'Raw orange, peeled edible portion.', { caloriesKcal: 47, proteinG: 0.9, carbohydratesG: 11.8, fatG: 0.1 }, 130, ['santra'], { reference: usda }),
  food('oats', 'Oats', 'Rice and Grains', 'Dry rolled oats; prepared value changes with added liquid.', { caloriesKcal: 379, proteinG: 13.2, carbohydratesG: 67.7, fatG: 6.5 }, 40, ['rolled oats'], { reference: usda }),
  food('bread', 'Bread', 'Rice and Grains', 'Plain whole-wheat bread; brand and recipe vary.', { caloriesKcal: 252, proteinG: 12.5, carbohydratesG: 43, fatG: 3.5 }, 32, ['whole wheat bread'], { reference: usda }),
  food('peanut-butter', 'Peanut Butter', 'Nuts and Seeds', 'Smooth peanut butter; added sugar and oil vary.', { caloriesKcal: 588, proteinG: 25, carbohydratesG: 20, fatG: 50 }, 16, ['peanut spread'], { reference: usda }),
  food('almonds', 'Almonds', 'Nuts and Seeds', 'Plain raw almonds.', { caloriesKcal: 579, proteinG: 21.2, carbohydratesG: 21.6, fatG: 49.9 }, 28, ['badam'], { reference: usda }),
  food('peanuts', 'Peanuts', 'Nuts and Seeds', 'Plain dry-roasted peanuts, unsalted.', { caloriesKcal: 587, proteinG: 24.4, carbohydratesG: 21.3, fatG: 49.7 }, 28, ['groundnuts', 'moongphali'], { reference: usda }),
  food('potato', 'Potato', 'Vegetables', 'Raw potato, edible portion; cooking changes water and oil content.', { caloriesKcal: 77, proteinG: 2, carbohydratesG: 17.5, fatG: 0.1 }, 150, ['aloo'], { bengaliName: 'আলু', reference: usda }),
  food('sweet-potato', 'Sweet Potato', 'Vegetables', 'Boiled sweet potato, no added fat.', { caloriesKcal: 76, proteinG: 1.4, carbohydratesG: 17.7, fatG: 0.1 }, 130, ['shakarkandi'], { reference: usda }),
  food('chicken-breast', 'Chicken Breast', 'Meat and Poultry', 'Skinless roasted chicken breast.', { caloriesKcal: 165, proteinG: 31, carbohydratesG: 0, fatG: 3.6 }, 120, ['chicken breast cooked'], { reference: usda }),
  food('fish', 'Fish', 'Fish and Seafood', 'Cooked lean fish; species and cooking method vary.', { caloriesKcal: 128, proteinG: 26, carbohydratesG: 0, fatG: 3 }, 120, ['cooked fish'], { reference: ifct }),
  food('paneer', 'Paneer', 'Dairy', 'Plain full-fat paneer; milk fat and moisture vary.', { caloriesKcal: 265, proteinG: 18.3, carbohydratesG: 1.2, fatG: 20.8 }, 80, ['cottage cheese indian'], { reference: ifct }),
  food('soybean', 'Soybean', 'Nuts and Seeds', 'Mature soybeans, boiled and drained.', { caloriesKcal: 173, proteinG: 16.6, carbohydratesG: 9.9, fatG: 9 }, 100, ['soya bean'], { reference: ifct }),
]

export const foodCatalog: readonly Food[] = [...regional, ...indian, ...common]

export function getCatalogFoodCount(): number {
  return foodCatalog.length
}
