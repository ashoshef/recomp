import { openDocs } from "/shared/session.js";
import { supabase } from "/shared/supabase.js";
import { planId, sendPlan } from "/shared/plan.js";

const db = await openDocs("little_bowls");   // everyone but approved accounts is sent to Wellfed
const DRAFT = "bowls-draft-" + db.userId;
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* Starter ingredients. v = kcal, protein, carbs, fat, fiber per 100 g. m = [grams, measure]. r = [cooked amount to dry or raw, word, grams in a dry cup]. */
const STARTER=[
{"id":"n08120","n":"Rolled oats","a":"oat","t":["#f3ddb0","#b48a4c"],"c":"grain","v":[379,13.15,67.7,6.52,10.1],"m":[[81,"cup"]],"q":0.5,"u":"cup"},
{"id":"n20137","n":"Quinoa, cooked","a":"quinoa","t":["#fff4d9","#cfae74"],"c":"grain","v":[120,4.4,21.3,1.92,2.8],"m":[[185,"cup"]],"q":0.75,"u":"cup","r":[0.33,"dry",170]},
{"id":"n20037","n":"Brown rice, cooked","a":"rice","t":["#eed3a1","#a97b3f"],"c":"grain","v":[123,2.74,25.58,0.97,1.6],"m":[[202,"cup"]],"q":0.75,"u":"cup","r":[0.34,"dry",185]},
{"id":"n20045","n":"White rice, cooked","a":"rice","t":["#fffaf0","#c9b79c"],"c":"grain","v":[130,2.69,28.17,0.28,0.4],"m":[[158,"cup"]],"q":0.75,"u":"cup","r":[0.36,"dry",185]},
{"id":"n20006","n":"Barley, cooked","a":"oat","t":["#fff4d9","#cfae74"],"c":"grain","v":[123,2.26,28.22,0.44,3.8],"m":[[157,"cup"]],"q":0.75,"u":"cup","r":[0.35,"dry",200]},
{"id":"n20013","n":"Bulgur, cooked","a":"quinoa","t":["#eed3a1","#a97b3f"],"c":"grain","v":[83,3.08,18.58,0.24,4.5],"m":[[182,"cup"]],"q":0.75,"u":"cup","r":[0.24,"dry",140]},
{"id":"n20032","n":"Millet, cooked","a":"quinoa","t":["#ffe07d","#bd9022"],"c":"grain","v":[119,3.51,23.67,1,1.3],"m":[[174,"cup"]],"q":0.75,"u":"cup","r":[0.31,"dry",200]},
{"id":"n20125","n":"Whole-wheat pasta, cooked","a":"noodle","t":["#eed3a1","#a97b3f"],"c":"grain","v":[149,5.99,30.07,1.71,3.9],"m":[[117,"cup"]],"q":1,"u":"cup","r":[0.42,"dry",91]},
{"id":"n18075","n":"Whole-wheat bread","a":"bread","t":["#eed3a1","#a97b3f"],"c":"grain","v":[252,12.45,42.71,3.5,6],"m":[[32,"slice"]],"q":1,"u":"slice"},
{"id":"n18449","n":"Corn tortilla","a":"coin","t":["#ffe07d","#bd9022"],"c":"grain","v":[222,5.7,46.6,2.5,5.2],"m":[[26,"tortilla"]],"q":2,"u":"tortilla"},
{"id":"n16109","n":"Soybeans, cooked","a":"bean","t":["#fff4d9","#cfae74"],"c":"bean","v":[172,18.21,8.36,8.97,6],"m":[[172,"cup"],[10.7,"tbsp"]],"q":0.75,"u":"cup","r":[0.39,"dry",186]},
{"id":"n16070","n":"Lentils, cooked","a":"lentil","t":["#c98f63","#7a4a2c"],"c":"bean","v":[116,9.02,20.13,0.38,7.9],"m":[[198,"cup"],[12.3,"tbsp"]],"q":0.75,"u":"cup","r":[0.33,"dry",192]},
{"id":"n16057","n":"Chickpeas, cooked","a":"chick","t":["#f3ddb0","#b48a4c"],"c":"bean","v":[164,8.86,27.42,2.59,7.6],"m":[[164,"cup"]],"q":0.75,"u":"cup","r":[0.43,"dry",200]},
{"id":"n16015","n":"Black beans, cooked","a":"bean","t":["#6b5468","#3a2838"],"c":"bean","v":[132,8.86,23.71,0.54,8.7],"m":[[172,"cup"]],"q":0.75,"u":"cup","r":[0.39,"dry",194]},
{"id":"n16033","n":"Kidney beans, cooked","a":"bean","t":["#f0837b","#b13f45"],"c":"bean","v":[127,8.67,22.8,0.5,7.4],"m":[[177,"cup"],[11,"tbsp"]],"q":0.75,"u":"cup","r":[0.38,"dry",184]},
{"id":"n16050","n":"White beans, cooked","a":"bean","t":["#fffaf0","#c9b79c"],"c":"bean","v":[139,9.73,25.09,0.35,6.3],"m":[[179,"cup"],[11.2,"tbsp"]],"q":0.75,"u":"cup","r":[0.42,"dry",202]},
{"id":"n11212","n":"Edamame, cooked","a":"bean","t":["#a5d67b","#4f8a41"],"c":"bean","v":[121,11.91,8.91,5.2,5.2],"m":[[155,"cup"]],"q":0.75,"u":"cup"},
{"id":"n16426","n":"Tofu, firm","a":"cube","t":["#fff4d9","#cfae74"],"c":"bean","v":[144,17.27,2.78,8.72,2.3],"m":[[252,"cup"],[324,"block"]],"q":0.5,"u":"cup"},
{"id":"n16114","n":"Tempeh","a":"cube","t":["#eed3a1","#a97b3f"],"c":"bean","v":[192,20.29,7.64,10.8,0],"m":[[166,"cup"]],"q":0.5,"u":"cup"},
{"id":"n16158","n":"Hummus","a":"cream","t":["#f3ddb0","#b48a4c"],"c":"bean","v":[166,7.9,14.29,9.6,6],"m":[[15,"tbsp"],[246,"cup"]],"q":3,"u":"tbsp"},
{"id":"mixroast","n":"Roasted veggies","a":"batch","t":["#ffb066", "#c4702a"],"c":"veg","q":1.5,"u":"cup"},
{"id":"n11507","n":"Sweet potato, raw","a":"cube","t":["#ffb066","#c4702a"],"c":"veg","v":[86.0,1.57,20.12,0.05,3.0],"m":[[133,"cup"],[130,"medium potato"]],"q":1,"u":"cup"},
{"id":"n11485","n":"Butternut squash, raw","a":"cube","t":["#ffe07d","#bd9022"],"c":"veg","v":[45.0,1.0,11.69,0.1,2.0],"m":[[140,"cup"]],"q":1,"u":"cup"},
{"id":"n11352","n":"Potatoes, raw","a":"cube","t":["#f3ddb0","#b48a4c"],"c":"veg","v":[77.0,2.05,17.49,0.09,2.1],"m":[[150,"cup"]],"q":1,"u":"cup"},
{"id":"n11080","n":"Beets, raw","a":"coin","t":["#f0837b","#b13f45"],"c":"veg","v":[43.0,1.61,9.56,0.17,2.8],"m":[[136,"cup"],[82,"beet"]],"q":1,"u":"cup"},
{"id":"n11209","n":"Eggplant","a":"coin","t":["#c39be0","#75499c"],"c":"veg","v":[25.0,0.98,5.88,0.18,3.0],"m":[[82,"cup"]],"q":1,"u":"cup"},
{"id":"n11011","n":"Asparagus","a":"strip","t":["#a5d67b","#4f8a41"],"c":"veg","v":[20.0,2.2,3.88,0.12,2.1],"m":[[134,"cup"]],"q":1,"u":"cup"},
{"id":"n11457","n":"Spinach","a":"leaf","t":["#79bb6a","#35703a"],"c":"veg","v":[23,2.86,3.63,0.39,2.2],"m":[[30,"cup"],[340,"bunch"]],"q":2,"u":"cup"},
{"id":"n11233","n":"Kale","a":"leaf","t":["#a5d67b","#4f8a41"],"c":"veg","v":[49,4.28,8.75,0.93,3.6],"m":[[16,"cup"]],"q":2,"u":"cup"},
{"id":"n11251","n":"Romaine","a":"leaf","t":["#a5d67b","#4f8a41"],"c":"veg","v":[17,1.23,3.29,0.3,2.1],"m":[[47,"cup"]],"q":2,"u":"cup"},
{"id":"n11090","n":"Broccoli","a":"broc","t":["#a5d67b","#4f8a41"],"c":"veg","v":[34,2.82,6.64,0.37,2.6],"m":[[91,"cup"],[608,"bunch"]],"q":1,"u":"cup"},
{"id":"n11124","n":"Carrots","a":"coin","t":["#ffb066","#c4702a"],"c":"veg","v":[41,0.93,9.58,0.24,2.8],"m":[[128,"cup"],[61,"medium carrot"]],"q":0.5,"u":"cup"},
{"id":"n11821","n":"Red bell pepper","a":"strip","t":["#f0837b","#b13f45"],"c":"veg","v":[31,0.99,6.03,0.3,2.1],"m":[[149,"cup"],[119,"medium pepper"]],"q":0.5,"u":"cup"},
{"id":"n11477","n":"Zucchini","a":"coin","t":["#a5d67b","#4f8a41"],"c":"veg","v":[17,1.21,3.11,0.32,1],"m":[[124,"cup"],[196,"medium zucchini"]],"q":1,"u":"cup"},
{"id":"n11508","n":"Sweet potato, baked","a":"cube","t":["#ffb066","#c4702a"],"c":"veg","v":[90,2.01,20.71,0.15,3.3],"m":[[200,"cup"],[114,"medium potato"]],"q":0.75,"u":"cup"},
{"id":"n11135","n":"Cauliflower","a":"broc","t":["#fffaf0","#c9b79c"],"c":"veg","v":[25,1.92,4.97,0.28,2],"m":[[107,"cup"]],"q":1,"u":"cup"},
{"id":"n11260","n":"Mushrooms","a":"coin","t":["#f3ddb0","#b48a4c"],"c":"veg","v":[22,3.09,3.26,0.34,1],"m":[[70,"cup"]],"q":1,"u":"cup"},
{"id":"n11529","n":"Tomatoes","a":"slice","t":["#f0837b","#b13f45"],"c":"veg","v":[18,0.88,3.89,0.2,1.2],"m":[[149,"cup"],[123,"medium tomato"]],"q":0.5,"u":"cup"},
{"id":"n11205","n":"Cucumber","a":"coin","t":["#a5d67b","#4f8a41"],"c":"veg","v":[15,0.65,3.63,0.11,0.5],"m":[[104,"cup"],[301,"cucumber"]],"q":0.5,"u":"cup"},
{"id":"n11112","n":"Red cabbage","a":"strip","t":["#c39be0","#75499c"],"c":"veg","v":[31,1.43,7.37,0.16,2.1],"m":[[89,"cup"]],"q":1,"u":"cup"},
{"id":"n11052","n":"Green beans","a":"strip","t":["#79bb6a","#35703a"],"c":"veg","v":[31,1.83,6.97,0.22,2.7],"m":[[100,"cup"]],"q":1,"u":"cup"},
{"id":"n11098","n":"Brussels sprouts","a":"chick","t":["#a5d67b","#4f8a41"],"c":"veg","v":[43,3.38,8.95,0.3,3.8],"m":[[88,"cup"],[19,"sprout"]],"q":1,"u":"cup"},
{"id":"n11167","n":"Corn","a":"quinoa","t":["#ffe07d","#bd9022"],"c":"veg","v":[86,3.27,18.7,1.35,2],"m":[[145,"cup"]],"q":0.5,"u":"cup"},
{"id":"n11313","n":"Green peas, cooked","a":"chick","t":["#a5d67b","#4f8a41"],"c":"veg","v":[78,5.15,14.26,0.27,4.5],"m":[[160,"cup"]],"q":0.5,"u":"cup"},
{"id":"n11282","n":"Onion","a":"strip","t":["#c39be0","#75499c"],"c":"veg","v":[40,1.1,9.34,0.1,1.7],"m":[[160,"cup"],[110,"medium onion"]],"q":0.25,"u":"cup"},
{"id":"n09037","n":"Avocado","a":"avo","t":["#a5d67b","#4f8a41"],"c":"fruit","v":[160,2,8.53,14.66,6.7],"m":[[150,"cup"],[201,"avocado"]],"q":0.5,"u":"cup"},
{"id":"n09050","n":"Blueberries","a":"berry","t":["#8b93e6","#4649a0"],"c":"fruit","v":[57,0.74,14.49,0.33,2.4],"m":[[148,"cup"]],"q":0.5,"u":"cup"},
{"id":"n09316","n":"Strawberries","a":"straw","t":["#f0837b","#b13f45"],"c":"fruit","v":[32,0.67,7.68,0.3,2],"m":[[152,"cup"]],"q":0.5,"u":"cup"},
{"id":"n09302","n":"Raspberries","a":"berry","t":["#f0837b","#b13f45"],"c":"fruit","v":[52,1.2,11.94,0.65,6.5],"m":[[123,"cup"]],"q":0.5,"u":"cup"},
{"id":"n09040","n":"Banana","a":"slice","t":["#ffe07d","#bd9022"],"c":"fruit","v":[89,1.09,22.84,0.33,2.6],"m":[[118,"medium banana"],[150,"cup, sliced"]],"q":1,"u":"medium banana"},
{"id":"n09003","n":"Apple","a":"crescent","t":["#f0837b","#b13f45"],"c":"fruit","v":[52,0.26,13.81,0.17,2.4],"m":[[182,"medium apple"],[109,"cup, sliced"]],"q":1,"u":"medium apple"},
{"id":"n09176","n":"Mango","a":"cube","t":["#ffe07d","#bd9022"],"c":"fruit","v":[60,0.82,14.98,0.38,1.6],"m":[[165,"cup"]],"q":0.5,"u":"cup"},
{"id":"n09236","n":"Peach","a":"crescent","t":["#ffb066","#c4702a"],"c":"fruit","v":[39,0.91,9.54,0.25,1.5],"m":[[154,"cup"]],"q":1,"u":"cup"},
{"id":"n09148","n":"Kiwi","a":"slice","t":["#a5d67b","#4f8a41"],"c":"fruit","v":[61,1.14,14.66,0.52,3],"m":[[69,"kiwi"],[180,"cup, sliced"]],"q":1,"u":"kiwi"},
{"id":"n09421","n":"Dates, medjool","a":"bean","t":["#c98f63","#7a4a2c"],"c":"fruit","v":[277,1.81,74.97,0.15,6.7],"m":[[24,"date"]],"q":2,"u":"date"},
{"id":"n09298","n":"Raisins","a":"bean","t":["#6b5468","#3a2838"],"c":"fruit","v":[299,3.07,79.18,0.46,3.7],"m":[[145,"cup"]],"q":0.25,"u":"cup"},
{"id":"n14067","n":"Protein powder","a":"powder","t":["#fff4d9","#cfae74"],"c":"protein","v":[388,55.56,28.89,5.56,6.7],"m":[[45,"scoop"]],"q":1,"u":"scoop"},
{"id":"n16222","n":"Soymilk","a":"milk","t":["#fffaf0","#c9b79c"],"c":"protein","v":[33,2.86,1.74,1.61,0.5],"m":[[243,"cup"]],"q":1,"u":"cup"},
{"id":"n14091","n":"Almond milk","a":"milk","t":["#fffaf0","#c9b79c"],"c":"protein","v":[15,0.59,0.58,1.1,0],"m":[[262,"cup"]],"q":1,"u":"cup"},
{"id":"n01079","n":"Milk, 2%","a":"milk","t":["#fffaf0","#c9b79c"],"c":"protein","v":[50,3.3,4.8,1.98,0],"m":[[244,"cup"]],"q":1,"u":"cup"},
{"id":"n01256","n":"Greek yogurt, nonfat","a":"cream","t":["#fffaf0","#c9b79c"],"c":"protein","v":[59,10.19,3.6,0.39,0],"m":[[227,"cup"],[170,"container"]],"q":0.75,"u":"cup"},
{"id":"n01015","n":"Cottage cheese, 2%","a":"cream","t":["#fffaf0","#c9b79c"],"c":"protein","v":[81,10.45,4.76,2.27,0],"m":[[226,"cup"]],"q":0.5,"u":"cup"},
{"id":"n01129","n":"Egg, hard-boiled","a":"egg","t":["#ffe07d","#bd9022"],"c":"protein","v":[155,12.58,1.12,10.61,0],"m":[[50,"large egg"]],"q":2,"u":"large egg"},
{"id":"n15237","n":"Salmon, cooked","a":"fish","t":["#ffb3b0","#cf6a68"],"c":"protein","v":[206,22.1,0,12.35,0],"m":[[28.35,"oz"]],"q":4,"u":"oz","r":[1.08,"raw"]},
{"id":"n15184","n":"Tuna, canned in water","a":"fish","t":["#ffb3b0","#cf6a68"],"c":"protein","v":[116,25.51,0,0.82,0],"m":[[165,"can"],[28.35,"oz"]],"q":1,"u":"can"},
{"id":"n15016","n":"Cod, cooked","a":"fish","t":["#fffaf0","#c9b79c"],"c":"protein","v":[105,22.83,0,0.86,0],"m":[[28.35,"oz"]],"q":4,"u":"oz","r":[1.28,"raw"]},
{"id":"n15271","n":"Shrimp, cooked","a":"shrimp","t":["#ffb3b0","#cf6a68"],"c":"protein","v":[99,23.98,0.2,0.28,0],"m":[[28.35,"oz"]],"q":4,"u":"oz","r":[1.19,"raw"]},
{"id":"n05064","n":"Chicken breast, cooked","a":"meat","t":["#f3ddb0","#b48a4c"],"c":"protein","v":[165,31.02,0,3.57,0],"m":[[28.35,"oz"],[140,"cup"]],"q":4,"u":"oz","r":[1.38,"raw"]},
{"id":"n05306","n":"Ground turkey, cooked","a":"quinoa","t":["#c98f63","#7a4a2c"],"c":"protein","v":[203,27.37,0,10.4,0],"m":[[28.35,"oz"]],"q":4,"u":"oz","r":[1.39,"raw"]},
{"id":"n01019","n":"Feta","a":"cube","t":["#fffaf0","#c9b79c"],"c":"protein","v":[264,14.21,4.09,21.28,0],"m":[[150,"cup"],[28.35,"oz"]],"q":0.25,"u":"cup"},
{"id":"n04053","n":"Olive oil","a":"oil","t":["#ffe07d","#bd9022"],"c":"fat","v":[884,0,0,100,0],"m":[[13.5,"tbsp"],[4.5,"tsp"]],"q":1,"u":"tbsp"},
{"id":"n12061","n":"Almonds","a":"nut","t":["#c98f63","#7a4a2c"],"c":"fat","v":[579,21.15,21.55,49.93,12.5],"m":[[143,"cup"],[28.35,"oz"]],"q":0.25,"u":"cup"},
{"id":"n12155","n":"Walnuts","a":"nut","t":["#eed3a1","#a97b3f"],"c":"fat","v":[654,15.23,13.71,65.21,6.7],"m":[[117,"cup"],[28.35,"oz"]],"q":0.25,"u":"cup"},
{"id":"n12087","n":"Cashews","a":"bean","t":["#f3ddb0","#b48a4c"],"c":"fat","v":[553,18.22,30.19,43.85,3.3],"m":[[28.35,"oz"]],"q":1,"u":"oz"},
{"id":"n16398","n":"Peanut butter","a":"cream","t":["#eed3a1","#a97b3f"],"c":"fat","v":[598,22.21,22.31,51.36,5],"m":[[16,"tbsp"],[258,"cup"]],"q":1,"u":"tbsp"},
{"id":"n12195","n":"Almond butter","a":"cream","t":["#c98f63","#7a4a2c"],"c":"fat","v":[614,20.96,18.82,55.5,10.3],"m":[[16,"tbsp"],[250,"cup"]],"q":1,"u":"tbsp"},
{"id":"n12166","n":"Tahini","a":"cream","t":["#f3ddb0","#b48a4c"],"c":"fat","v":[595,17,21.19,53.76,9.3],"m":[[15,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n12006","n":"Chia seeds","a":"seed","t":["#6b5468","#3a2838"],"c":"fat","v":[486,16.54,42.12,30.74,34.4],"m":[[28.35,"oz"]],"q":1,"u":"oz"},
{"id":"n12012","n":"Hemp seeds","a":"seed","t":["#a5d67b","#4f8a41"],"c":"fat","v":[553,31.56,8.67,48.75,4],"m":[[10,"tbsp"]],"q":2,"u":"tbsp"},
{"id":"n12220","n":"Flaxseed, whole","a":"seed","t":["#c98f63","#7a4a2c"],"c":"fat","v":[534,18.29,28.88,42.16,27.3],"m":[[10.3,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n12014","n":"Pumpkin seeds","a":"seed","t":["#79bb6a","#35703a"],"c":"fat","v":[559,30.23,10.71,49.05,6],"m":[[28.35,"oz"],[129,"cup"]],"q":1,"u":"oz"},
{"id":"n12023","n":"Sesame seeds","a":"seed","t":["#f3ddb0","#b48a4c"],"c":"fat","v":[573,17.73,23.45,49.67,11.8],"m":[[9,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n09152","n":"Lemon juice","a":"oil","t":["#ffe07d","#bd9022"],"c":"flavor","v":[22,0.35,6.9,0.24,0.3],"m":[[15.25,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n16123","n":"Soy sauce","a":"oil","t":["#c98f63","#7a4a2c"],"c":"flavor","v":[53,8.14,4.93,0.57,0.8],"m":[[16,"tbsp"],[5.3,"tsp"]],"q":1,"u":"tbsp"},
{"id":"n02069","n":"Balsamic vinegar","a":"oil","t":["#6b5468","#3a2838"],"c":"flavor","v":[88,0.49,17.03,0,0],"m":[[16,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n16112","n":"Miso","a":"cream","t":["#c98f63","#7a4a2c"],"c":"flavor","v":[198,12.79,25.37,6.01,5.4],"m":[[17,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n19353","n":"Maple syrup","a":"oil","t":["#ffb066","#c4702a"],"c":"flavor","v":[260,0.04,67.04,0.06,0],"m":[[20,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n19296","n":"Honey","a":"oil","t":["#ffe07d","#bd9022"],"c":"flavor","v":[304,0.3,82.4,0,0.2],"m":[[21,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n02010","n":"Cinnamon","a":"spice","t":["#c98f63","#7a4a2c"],"c":"flavor","v":[247,3.99,80.59,1.24,53.1],"m":[[2.6,"tsp"],[7.9,"tbsp"]],"q":1,"u":"tsp"},
{"id":"n19165","n":"Cocoa powder","a":"spice","t":["#c98f63","#7a4a2c"],"c":"flavor","v":[228,19.6,57.9,13.7,37],"m":[[5.4,"tbsp"]],"q":1,"u":"tbsp"},
{"id":"n11215","n":"Garlic","a":"nut","t":["#fffaf0","#c9b79c"],"c":"flavor","v":[149,6.36,33.06,0.5,2.1],"m":[[3,"clove"],[2.8,"tsp"]],"q":1,"u":"clove"},
{"id":"n11118","n":"Kimchi","a":"leaf","t":["#f0837b","#b13f45"],"c":"flavor","v":[15,1.1,2.4,0.5,1.6],"m":[[150,"cup"]],"q":0.25,"u":"cup"}
];
const TINT={"oat":["#f3ddb0","#b48a4c"],"white":["#fffaf0","#c9b79c"],"tan":["#eed3a1","#a97b3f"],"brown":["#c98f63","#7a4a2c"],"black":["#6b5468","#3a2838"],"red":["#f0837b","#b13f45"],"green":["#a5d67b","#4f8a41"],"deep":["#79bb6a","#35703a"],"orange":["#ffb066","#c4702a"],"yellow":["#ffe07d","#bd9022"],"blue":["#8b93e6","#4649a0"],"purple":["#c39be0","#75499c"],"pink":["#ffb3b0","#cf6a68"],"cream":["#fff4d9","#cfae74"]};
const CUR=new Map(STARTER.map(f=>[f.id,{...f,m:(f.m||[]).map(([g,l])=>({g,l}))}]));
const CATS={grain:'Grains',bean:'Beans & soy',veg:'Vegetables',fruit:'Fruit',protein:'Milk, eggs, fish & protein',fat:'Nuts, seeds & fats',flavor:'Flavor'};
const SLOT={breakfast:'Breakfast',lunch:'Lunch',dinner:'Dinner',snack:'Snack'},PL={breakfast:'breakfasts',lunch:'lunches',dinner:'dinners',snack:'snacks'};
const byName=n=>STARTER.find(f=>f.n===n).id;
/* A batch is a mini prep: parts by weight plus oil in tsp per cup. Meals point at the batch, so changing its parts changes every meal that uses it. */
const combo=(...n)=>({parts:n.map(x=>({f:byName(x),p:1})),oil:0});
const COMBOS=[combo('Sweet potato, raw','Green beans'),combo('Broccoli','Zucchini','Tomatoes'),combo('Broccoli','Carrots','Red bell pepper','Zucchini','Onion'),combo('Cauliflower','Chickpeas, cooked','Onion'),combo('Brussels sprouts','Butternut squash, raw')];
Object.assign(CUR.get('mixroast'),COMBOS[2]);
const BPICK=['Sweet potato, raw','Green beans','Broccoli','Zucchini','Tomatoes','Carrots','Red bell pepper','Onion','Cauliflower','Brussels sprouts','Butternut squash, raw','Beets, raw','Asparagus','Eggplant','Mushrooms','Potatoes, raw','Chickpeas, cooked','Garlic'];
const main=['Soybeans, cooked','Quinoa, cooked','Roasted veggies','Olive oil','Lentils, cooked','Spinach','Brown rice, cooked','Black beans, cooked','Chickpeas, cooked','Tofu, firm','Sweet potato, baked','Broccoli','Kale','Avocado','Salmon, cooked','Chicken breast, cooked','Tahini','Pumpkin seeds'];
const PICK={breakfast:['Rolled oats','Soymilk','Blueberries','Protein powder','Banana','Strawberries','Raspberries','Chia seeds','Almond butter','Walnuts','Greek yogurt, nonfat','Egg, hard-boiled','Cinnamon','Maple syrup','Hemp seeds'],lunch:main,dinner:main,snack:['Apple','Almond butter','Carrots','Hummus','Almonds','Walnuts','Edamame, cooked','Banana','Greek yogurt, nonfat','Raspberries','Dates, medjool','Cottage cheese, 2%','Egg, hard-boiled','Pumpkin seeds']};
const mains=[['Soybeans, cooked','Quinoa, cooked','Roasted veggies','Olive oil'],['Lentils, cooked','Spinach','Brown rice, cooked'],['Salmon, cooked','Edamame, cooked','Brown rice, cooked','Red cabbage','Sesame seeds']];
const IDEA={breakfast:[['Rolled oats','Soymilk','Blueberries','Protein powder'],['Greek yogurt, nonfat','Raspberries','Walnuts','Honey']],lunch:mains,dinner:mains,snack:[['Apple','Almond butter'],['Carrots','Cucumber','Hummus']]};

/* ---------- drawing: broad ingredient pictures, scattered to fill a wedge of the bowl ---------- */
const rng=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const st=(d,w=1.7)=>`stroke="${d}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`,W='<ellipse cx="-2.4" cy="-2.6" rx="1.9" ry="1.2" fill="#fff" opacity=".65"/>';
const coin=(c,d,r=8.5)=>`<circle r="${r}" fill="${c}" ${st(d)}/><circle r="${r*.55}" fill="#fff" opacity=".4"/>`;
const strip=(c,d)=>`<rect x="-10" y="-3.6" width="20" height="7.2" rx="3.6" fill="${c}" ${st(d)}/><path d="M-5 -1H4" ${st('#fff',1.4)} opacity=".6"/>`;
const broc=(c,d)=>`<path d="M-2.5 2L-3 9H3L2.5 2Z" fill="#d9ecb4" ${st(d)}/><path d="M-9 1A5 5 0 0 1 -6 -6A6 6 0 0 1 6 -6A5 5 0 0 1 9 1Q0 6 -9 1Z" fill="${c}" ${st(d)}/>`;
const U={ // pitch, drawing
oat:[10,(c,d)=>`<ellipse rx="6" ry="4.2" fill="${c}" ${st(d,1.4)}/><path d="M-3.5 0H3.5" ${st(d,1.1)} opacity=".6"/>`],
rice:[8.6,(c,d)=>`<ellipse rx="5.2" ry="2.3" fill="${c}" ${st(d,1.2)}/>`],
quinoa:[8,(c,d)=>`<circle r="3.3" fill="${c}" ${st(d,1.2)}/><path d="M-1 .8A1.6 1.6 0 0 1 1.4 -.6" fill="none" ${st(d,.9)}/>`],
bean:[13,(c,d)=>`<path d="M-7 1C-8 -6 7 -7 7.5 0C8 5 3 5.5 1 3.4C-1 2 -2 5.6 -4.4 5C-6 4.6 -6.8 3 -7 1Z" fill="${c}" ${st(d)}/>`+W],
lentil:[9.4,(c,d)=>`<circle r="4.4" fill="${c}" ${st(d,1.4)}/><circle r="2" cx="-.8" cy="-.8" fill="#fff" opacity=".35"/>`],
chick:[13.4,(c,d)=>`<circle r="6.4" fill="${c}" ${st(d)}/>`+W],
leaf:[16,(c,d)=>`<path d="M-11 0Q-3 -10 11 0Q-3 10 -11 0Z" fill="${c}" ${st(d)}/><path d="M-9 0H5" ${st(d,1.2)}/>`,8],
berry:[15,(c,d)=>`<circle r="7.4" fill="${c}" ${st(d)}/><path d="M0 -3L1 -1L3 0L1 1L0 3L-1 1L-3 0L-1 -1Z" fill="${d}"/>`+'<ellipse cx="-3.4" cy="-3.6" rx="1.8" ry="1.2" fill="#fff" opacity=".7"/>'],
straw:[19,(c,d)=>`<path d="M0 10C-10 3 -9 -7 -3 -7Q0 -8 3 -7C9 -7 10 3 0 10Z" fill="${c}" ${st(d)}/><path d="M-5 -7Q0 -12 5 -7Q0 -4 -5 -7Z" fill="#8fcf74" ${st('#4f8a41',1.3)}/><path d="M-3 -1v.6M3 -1v.6M0 3v.6" ${st('#ffe9a6',1.5)}/>`],
slice:[22,(c,d)=>`<circle r="10" fill="${c}" ${st(d)}/><circle r="6.6" fill="#fff" opacity=".45"/>${[0,1,2,3,4].map(i=>`<circle cx="${(4*Math.cos(i*1.257)).toFixed(1)}" cy="${(4*Math.sin(i*1.257)).toFixed(1)}" r="1" fill="${d}"/>`).join('')}`],
crescent:[20,(c,d)=>`<path d="M-11 -3A11.5 11.5 0 0 0 11 -3Q0 3 -11 -3Z" fill="${c}" ${st(d)}/><path d="M-9 -2Q0 3.5 9 -2" fill="none" ${st('#fff6df',2.6)}/>`],
coin:[18,(c,d)=>coin(c,d)],cube:[17,(c,d)=>`<rect x="-7.5" y="-7.5" width="15" height="15" rx="3.6" fill="${c}" ${st(d)}/><path d="M-4 -4H2" ${st('#fff',2)} opacity=".7"/>`],
strip:[15,strip,13],broc:[19,broc],noodle:[12,(c,d)=>`<path d="M-13 0Q-6 -8 0 0T13 0" fill="none" ${st(d,6)}/><path d="M-13 0Q-6 -8 0 0T13 0" fill="none" ${st(c,3.4)}/>`],
nut:[15,(c,d)=>`<path d="M0 -9C6 -4 7 8 0 8S-6 -4 0 -9Z" fill="${c}" ${st(d)}/><path d="M0 -5V4" ${st(d,1)} opacity=".6"/>`],
roast:[18,(c,d,R)=>[()=>broc('#9ccb74','#4f8a41'),()=>coin('#ffb066','#c4702a'),()=>`<rect x="-7" y="-6" width="14" height="12" rx="4" fill="#f0837b" ${st('#b13f45')}/>`,()=>`<path d="M-9 -3A9 9 0 0 0 9 -3Z" fill="#eaf3bd" ${st('#5f9147',2.4)}/>`,()=>`<path d="M-8 3A8.5 8.5 0 0 1 8 3" fill="none" ${st('#75499c',5.4)}/><path d="M-8 3A8.5 8.5 0 0 1 8 3" fill="none" ${st('#d9bdee',2.6)}/>`][Math.floor(R()*5)]()]};
const BIG={
fish:(c,d)=>`<path d="M-27 6C-26 -12 14 -17 27 -6Q30 10 18 13Q-10 19 -27 6Z" fill="${c}" ${st(d,2.4)}/><path d="M-14 -5Q-9 4 -14 12M-1 -9Q4 2 -1 14M12 -10Q17 1 12 13" fill="none" ${st('#fff',2.4)} opacity=".75"/>`,
meat:(c,d)=>[-14,0,14].map(x=>`<rect x="${x-8}" y="-16" width="16" height="32" rx="7.5" fill="#fff3dc" ${st(d,2.2)}/><path d="M${x-7} -8Q${x} -15 ${x+7} -8" fill="${c}" ${st(d,2.2)}/>`).join(''),
egg:()=>`<ellipse rx="20" ry="16.5" fill="#fff" ${st('#d9b968',2.2)}/><circle cx="1" r="8.6" fill="#ffc94d" ${st('#d08f1c',1.8)}/><ellipse cx="-2" cy="-3" rx="2.6" ry="1.7" fill="#fff" opacity=".8"/>`,
shrimp:(c,d)=>`<path d="M12 -13A15 15 0 1 0 14 11L7 6A8 8 0 1 1 6 -6Z" fill="${c}" ${st(d,2.2)}/><path d="M-8 -9L-3 -4M-15 1H-8M-9 10L-4 5" ${st(d,1.8)}/><path d="M12 11L21 8L18 17Z" fill="${c}" ${st(d,2)}/>`,
bread:(c,d)=>`<path d="M-20 17V-5C-28 -20 28 -20 20 -5V17Q20 20 17 20H-17Q-20 20 -20 17Z" fill="${c}" ${st(d,2.4)}/><path d="M-8 -3h.1M5 -6h.1M2 6h.1M-9 9h.1M11 7h.1" ${st(d,2.4)} opacity=".5"/>`,
avo:()=>`<path d="M-24 2C-24 -14 -6 -15 8 -9C24 -4 26 8 12 13C-4 19 -24 16 -24 2Z" fill="#dff0a3" ${st('#4f8a41',3.4)}/><circle cx="-9" cy="2" r="7.4" fill="#b9824f" ${st('#7a4a2c',1.8)}/>`,
cream:(c,d)=>`<path d="M-26 8C-30 -4 -18 -6 -16 -12C-10 -22 4 -20 9 -14C18 -16 28 -8 25 4C28 14 12 18 4 15C-6 20 -22 18 -26 8Z" fill="${c}" ${st(d,2.2)}/><path d="M-13 5C-14 -6 6 -10 10 -1C12 7 -3 9 -3 2" fill="none" ${st('#fff',3)} opacity=".8"/>`};
const TOP={
oil:(c,d,R)=>`<path d="M-62 -18Q-34 -52 -12 -14T30 -22T64 8" fill="none" ${st(d,9)} opacity=".45"/><path d="M-62 -18Q-34 -52 -12 -14T30 -22T64 8" fill="none" ${st(c,5.5)} opacity=".95"/><circle cx="24" cy="26" r="6" fill="${c}" ${st(d)}/><circle cx="-34" cy="24" r="4.4" fill="${c}" ${st(d)}/>`,
powder:(c,d,R)=>`<path d="M-36 6C-40 -12 -20 -16 -14 -24C0 -36 22 -26 24 -14C42 -10 42 12 26 18C10 32 -30 28 -36 6Z" fill="${c}" ${st(d,1.8)} stroke-dasharray="1 5"/>`+Array.from({length:26},()=>{const a=R()*6.3,r=30+R()*26;return`<circle cx="${(r*Math.cos(a)).toFixed(1)}" cy="${(r*Math.sin(a)*.8).toFixed(1)}" r="1.7" fill="${c}" ${st(d,.8)}/>`}).join(''),
seed:(c,d,R)=>Array.from({length:44},()=>{const a=R()*6.3,r=Math.sqrt(R())*84;return`<ellipse transform="translate(${(r*Math.cos(a)).toFixed(1)} ${(r*Math.sin(a)).toFixed(1)}) rotate(${Math.floor(R()*180)})" rx="3.6" ry="2.1" fill="${c}" ${st(d,1.2)}/>`}).join(''),
spice:(c,d,R)=>Array.from({length:60},()=>{const a=R()*6.3,r=Math.sqrt(R())*60;return`<circle cx="${(r*Math.cos(a)).toFixed(1)}" cy="${(r*Math.sin(a)).toFixed(1)}" r="${(1+R()*1.3).toFixed(1)}" fill="${d}" opacity=".7"/>`}).join('')};
const scatter=(f,inside,R,cx,cy,rad,sc=1)=>{const kid=()=>{let x=R()*f.kids.reduce((a,k)=>a+k.w,0);return f.kids.find(k=>(x-=k.w)<=0)||f.kids[0]},u=f.kids?[18]:U[f.a]||U.coin,p=u[0]*sc,py=(u[2]||u[0])*sc*.88;let o='',k=0;for(let y=-rad;y<=rad;y+=py,k++)for(let x=-rad+(k%2)*p/2;x<=rad;x+=p){const X=x+(R()-.5)*p*.3,Y=y+(R()-.5)*py*.3,t=Math.floor(R()*360);const k1=f.kids&&kid(),m=k1?(U[k1.a]||U.coin)[1](k1.t[0],k1.t[1],R):u[1](f.t[0],f.t[1],R);if(inside(X,Y))o+=`<g transform="translate(${(cx+X).toFixed(1)} ${(cy+Y).toFixed(1)}) rotate(${/roast|broc|straw/.test(k1?k1.a:f.a)?t%50-25:t}) scale(${sc})">${m}</g>`}return o};
const uri=(v,m)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v}">${m}</svg>`),memo=new Map,once=(k,f)=>{if(!memo.has(k)){if(memo.size>400)memo.clear();memo.set(k,f())}return memo.get(k)};
function dish(list,vessel){return once('D'+vessel+list.map(i=>i.f.id+i.f.a+i.f.t[0]+(i.f.sig||'')+Math.round(i.g)).join(),()=>{
  const plate=vessel==='plate',R0=plate?106:122,liq=list.filter(i=>i.f.a==='milk'),top=list.filter(i=>TOP[i.f.a]),sol=list.filter(i=>i.f.a!=='milk'&&!TOP[i.f.a]);
  let m=plate?`<circle cx="150" cy="150" r="146" fill="#fff" ${st('#d98ba0',4)}/><circle cx="150" cy="150" r="127" fill="none" ${st('#ffb9c8',5)} stroke-dasharray="1 13"/><circle cx="150" cy="150" r="109" fill="#fff7f3" ${st('#f3ccd5',2)}/>`:`<circle cx="150" cy="150" r="146" fill="#a9dcc8" ${st('#4b9079',4)}/><path d="M34 98A128 128 0 0 1 98 34" fill="none" ${st('#fff',7)} opacity=".6"/><circle cx="150" cy="150" r="125" fill="#fff8ea" ${st('#4b9079',3)}/>`;
  m+=`<clipPath id="c"><circle cx="150" cy="150" r="${R0}"/></clipPath><g clip-path="url(#c)">`;
  if(liq.length)m+=`<circle cx="150" cy="150" r="${R0}" fill="${liq[0].f.t[0]}"/><path d="M50 118Q64 72 104 54M250 186Q236 226 200 246" fill="none" ${st(liq[0].f.t[1],3)} opacity=".45"/>`;
  const R1=liq.length?R0-20:R0,ws=sol.map(i=>Math.min(15,Math.max(6,Math.sqrt(i.g||1)))),sum=ws.reduce((a,b)=>a+b,0);let a=-2.1;
  sol.forEach((i,n)=>{const w=ws[n]/sum*Math.PI*2,b=a+w,one=sol.length===1,{t:[c,d]}=i.f,P=t=>`${(150+R1*Math.cos(t)).toFixed(1)} ${(150+R1*Math.sin(t)).toFixed(1)}`,R=rng(i.f.id),A=a;
    m+=one?`<circle cx="150" cy="150" r="${R1}" fill="${c}"/><circle cx="150" cy="150" r="${R1}" fill="${d}" opacity=".3"/>`:[c,d].map((x,q)=>`<path d="M150 150L${P(a)}A${R1} ${R1} 0 ${w>Math.PI?1:0} 1 ${P(b)}Z" fill="${x}" ${q?'opacity=".3"':''}/>`).join('');
    if(BIG[i.f.a]){const r=one?0:R1*.62,N=one?1:Math.max(1,Math.floor(w*r/56)),z=one?2.6:Math.min(1.7,Math.max(.95,w*r/60/N));for(let k=0;k<N;k++){const t=a+w*(k+.5)/N;m+=`<g transform="translate(${(150+r*Math.cos(t)).toFixed(1)} ${(150+r*Math.sin(t)).toFixed(1)}) rotate(${one?0:(t*180/Math.PI+90)%180>90?(t*180/Math.PI+90)%180-180:(t*180/Math.PI+90)%180}) scale(${z.toFixed(2)})">${BIG[i.f.a](c,d)}</g>`}}
    else m+=scatter(i.f,(x,y)=>{const r=Math.hypot(x,y);if(r>R1-4)return false;if(one)return true;let t=Math.atan2(y,x);while(t<A)t+=Math.PI*2;return t<A+w&&r*Math.min(t-A,A+w-t)>3},R,150,150,R1);
    a=b});
  top.forEach((i,n)=>{const R=rng(i.f.id),s=/oil|powder/.test(i.f.a);m+=`<g transform="translate(150 ${150}) ${s?`rotate(${n*70}) translate(${n?20:0} ${n?16:0})`:''} ${plate?'scale(.86)':''}">${TOP[i.f.a](...i.f.t,R)}</g>`});
  return uri('0 0 300 300',m+'</g>')})}
const ICON={milk:([c,d])=>`<path d="M22 12H78L71 86Q70 92 64 92H36Q30 92 29 86Z" fill="#fff" ${st('#7d9bb5',4)}/><path d="M26 36Q38 30 50 36T74 36L69 84Q68 88 64 88H36Q32 88 31 84Z" fill="${c}" ${st(d,2)}/>`,
oil:([c,d])=>`<rect x="41" y="6" width="18" height="14" rx="4" fill="#c98f63" ${st('#7a4a2c',3.4)}/><path d="M42 20H58V34Q74 42 74 56V84Q74 93 65 93H35Q26 93 26 84V56Q26 42 42 34Z" fill="${c}" ${st(d,4)}/><rect x="34" y="58" width="32" height="20" rx="6" fill="#fff" opacity=".85"/>`,
powder:([c,d])=>`<rect x="20" y="10" width="60" height="18" rx="7" fill="#8b93e6" ${st('#4649a0',4)}/><rect x="24" y="28" width="52" height="64" rx="10" fill="#fff" ${st('#4649a0',4)}/><path d="M36 66C32 54 44 54 50 46C56 54 68 54 64 66Q50 76 36 66Z" fill="${c}" ${st(d,3)}/>`,
spice:([c,d])=>`<rect x="30" y="10" width="40" height="18" rx="7" fill="#f0837b" ${st('#b13f45',4)}/><rect x="26" y="28" width="48" height="64" rx="12" fill="#fff" ${st('#8a7a95',4)}/><path d="M29 54H71V80Q71 89 62 89H38Q29 89 29 80Z" fill="${c}"/><path d="M42 19h.1M50 19h.1M58 19h.1" ${st('#fff',4)}/>`};
const icon=f=>once('I'+f.a+f.t[0]+(f.sig||''),()=>{const {a,t:[c,d]}=f;if(ICON[a])return uri('0 0 100 100',ICON[a](f.t));if(BIG[a])return uri('0 0 100 100',`<g transform="translate(50 50) scale(1.6)">${BIG[a](c,d)}</g>`);
  const g=a==='seed'?{...f,a:'rice'}:f,s=U[g.a]?.[0]<11?1.9:1.55;return uri('0 0 100 100',`<circle cx="50" cy="50" r="42" fill="${c}"/><circle cx="50" cy="50" r="42" fill="${d}" opacity=".3"/>`+scatter(g,(x,y)=>Math.hypot(x,y)<37,rng(a+c),50,50,42,s))});
const pic=(s,w,alt='')=>`<img src="${s}" width="${w}" height="${w}" alt="${esc(alt)}">`;

/* ---------- state ---------- */
const DAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],N=n=>Math.round(n).toLocaleString('en-US');
const blank=slot=>({id:null,slot,name:'',vessel:'bowl',days:null,items:[]});
let S={tab:'build',cat:'pick',day:0,prep:'list'},dr=blank('breakfast'),docs=new Map,store=null,ready=false,big=null,form=null,toastT,undo;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const base=(id,it)=>docs.get(id)?.k==='batch'?{...CUR.get(id),id,a:'batch',t:TINT.orange,c:'veg',q:1,u:'cup',...docs.get(id)}:CUR.get(id)||(docs.get(id)?.k==='food'?{id,...docs.get(id)}:null)||(it?.s?{id,...it.s}:null)||big?.get(id)||{id,n:'Removed ingredient',a:'coin',t:TINT.oat,c:'flavor',v:[0,0,0,0,0],m:[]};
const cupOf=f=>f.m.find(m=>/^cup/.test(m.l))?.g||130;
const mixUp=b=>{const P=b.parts.map(p=>({f:food(p.f,p),p:p.p})),W=P.reduce((a,x)=>a+x.p,0)||1,veg=P.length?1/P.reduce((a,x)=>a+x.p/W/cupOf(x.f),0):130,oil=(b.oil||0)*4.5,cup=veg+oil,O=CUR.get('n04053');
  const share=P.map(x=>({f:x.f,k:x.p/W*veg/cup})).concat(oil?[{f:O,k:oil/cup}]:[]),big=P.reduce((a,x)=>x.p>a.p?x:a,P[0]||{p:0,f:{t:TINT.orange}});
  return{...b,share,v:share.reduce((a,x)=>add5(a,x.f.v,x.k),Z),m:[{g:cup,l:'cup'}],t:big.f.t,kids:P.length?P.map(x=>({a:x.f.a,t:x.f.t,w:x.p})):null,sig:P.map(x=>x.f.a+x.f.t[0]+x.p).join(),what:P.map(x=>short(x.f.n).toLowerCase())}};
const food=(id,it)=>{const b=base(id,it);if(b.parts)return mixUp(b);const o=docs.get('f-'+id);return o?{...b,n:o.n,v:o.v,m:o.m,own:true}:b};
const grams=it=>{if(it.u==='g')return it.q;const m=food(it.f,it).m.find(m=>m.l===it.u);return m?it.q*m.g:it.g||0};
const add5=(a,b,k=1)=>a.map((x,i)=>x+(b[i]||0)*k),Z=[0,0,0,0,0];
const macros=m=>m.items.reduce((a,i)=>add5(a,food(i.f,i).v,grams(i)/100),Z);
const listOf=m=>m.items.map(i=>({f:food(i.f,i),g:grams(i)}));
const and=a=>a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'',Cap=s=>s&&s[0].toUpperCase()+s.slice(1);
const short=n=>n.split(',')[0];
const autoName=m=>{const a=m.items.map(i=>short(food(i.f,i).n).toLowerCase()).slice(0,3);const s=a.length>1?a.slice(0,-1).join(', ')+' and '+a.at(-1):a[0]||'';return s&&s[0].toUpperCase()+s.slice(1)};
const nameOf=m=>m.name||autoName(m)||'Untitled';
const meals=()=>[...docs].filter(([,d])=>d.k==='meal'&&Array.isArray(d.items)&&SLOT[d.slot]).map(([id,d])=>({id,...d})).sort((a,b)=>(a.pos||0)-(b.pos||0));
const plan0=()=>docs.get('plan')||{k:'plan',start:1,done:{}};
const dayName=(i,l)=>{const d=DAY[(plan0().start+i)%7];return l?d:d.slice(0,3)};
const free=(slot,not)=>slot==='snack'?7:Math.max(0,7-meals().filter(m=>m.slot===slot&&m.id!==not).reduce((a,m)=>a+m.days,0));
/* Breakfasts, lunches and dinners run one after another through the week. Snacks each start on day one. */
const layout=list=>{const at={},used={};for(const m of list){if(!m.days)continue;const s=m.slot==='snack'?0:used[m.slot]||0,e=Math.min(7,s+m.days);if(e>s)at[m.id]=[s,e];used[m.slot]=e}return{at,on:(d,slot)=>list.filter(m=>at[m.id]&&d>=at[m.id][0]&&d<at[m.id][1]&&(!slot||m.slot===slot))}};
const range=([s,e])=>e-s===7?'All week':e-s===1?dayName(s):dayName(s)+' to '+dayName(e-1);
const drDays=()=>Math.min(dr.days??(dr.slot==='snack'?7:free(dr.slot,dr.id)),free(dr.slot,dr.id));

/* ---------- amounts ---------- */
const FR=[[.25,'¼'],[1/3,'⅓'],[.5,'½'],[2/3,'⅔'],[.75,'¾']];
const frac=q=>{const i=Math.floor(q+.02),r=q-i;if(r<.03)return String(i);const f=FR.find(([x])=>Math.abs(x-r)<.03);return f?(i||'')+f[1]:String(+q.toFixed(q<1?2:1))};
const pl=(l,q)=>q<=1||/^(tbsp|tsp|oz|g|lb)$|s$/.test(l)?l:/^cup\b/.test(l)?l.replace('cup','cups'):/(potato|tomato|bunch)$/.test(l)?l+'es':l+'s';
const amt=(q,u)=>u==='g'?w(q):frac(q)+' '+pl(u,q);
const w=g=>g>=1000?+(g/1000).toFixed(2)+'\u00a0kg':(g>=100?Math.round(g/5)*5:g>=10?Math.round(g):+g.toFixed(1))+'\u00a0g';
const up=q=>Math.ceil(q*4-.12)/4;
const total=(f,g)=>{if(f.r){const x=g/1;const rawG=f.r[1]==='raw'?x*f.r[0]:x*f.r[0];return f.r[2]?`${frac(up(rawG/f.r[2]))} ${pl('cup',up(rawG/f.r[2]))} ${f.r[1]} (${w(rawG)})`:`${rawG>=454?+(rawG/453.6).toFixed(1)+' lb':Math.ceil(rawG/28.35)+' oz'} ${f.r[1]} (${w(rawG)})`}
  let m=f.m[0];if(!m)return w(g);let q=g/m.g;if(m.l==='tbsp'&&q>=8){q/=16;m={l:'cup'}}else if(m.l==='tsp'&&q>=6){q/=3;m={l:'tbsp'}}else if(m.l==='oz'&&q>=16){return +(q/16).toFixed(1)+` lb (${w(g)})`}q=up(q);return `${frac(q)} ${pl(m.l,q)} (${w(g)})`};
const made=(f,g)=>{const m=f.m[0],q=up(g/(m?.g||1));return f.r?`Makes about ${m?frac(q)+' '+pl(m.l,q):w(g)} cooked`:''};

/* ---------- saving: one row per entry in Supabase (app_documents), private to the signed-in account ---------- */
const chain={},clean=d=>JSON.parse(JSON.stringify(d));
const fail=e=>{console.error(e);toast('That did not save. Check your connection and try again.')};
const write=(id,d)=>{if(!store){toast('Still opening your meals. Try again in a moment.');return Promise.resolve(false)}const old=docs.get(id);d?docs.set(id,d=clean(d)):docs.delete(id);render();
  return chain[id]=(chain[id]||Promise.resolve()).then(async()=>{try{await(d?store.set(id,d):store.del(id));return true}catch(e){old?docs.set(id,old):docs.delete(id);render();fail(e);return false}})};
const note=t=>{$('notice').hidden=!t;$('notice').firstChild.textContent=t||''};
const connect=()=>{note('');db.load(d=>{docs=d;ready=true;store=db;note('');render()},()=>note(ready?'Could not refresh your meals. Check your connection.':'Your saved meals did not load. Check your connection and reopen the page.'))};
const loadBig=async()=>{if(big)return;try{const r=await fetch('/little-bowls/foods.json');if(!r.ok)throw 0;big=new Map((await r.json()).map(([id,n,c,a,t,v,m])=>[id,{id,n,c,a,t:TINT[t],v,m:m.map(([g,l])=>({g,l}))}]));if($('q').value)picker()}catch{big=null;if($('q').value)toast('The full food list did not load. Starter ingredients still work.')}};

/* ---------- build ---------- */
const macLine=v=>['protein','carbs','fat','fiber'].map((l,i)=>`<span><b>${N(v[i+1])}</b> g ${l}</span>`).join('');
function live(){
  const v=macros(dr),fr=free(dr.slot,dr.id),d=drDays();
  const src=dish(listOf(dr),dr.vessel),D=$('dish');if(D.src!==src){D.src=src;D.alt=dr.items.length?`${dr.vessel} with ${dr.items.map(i=>short(food(i.f,i).n)).join(', ')}`:`Empty ${dr.vessel}`}
  $('kcal').textContent=N(v[0]);$('mac').innerHTML=macLine(v);
  dr.items.forEach((it,n)=>{const e=$('k-'+n);if(e){const f=food(it.f,it),g=grams(it);e.textContent=`${N(f.v[0]*g/100)} kcal, ${N(f.v[1]*g/100)} g protein, ${w(g)}${f.share?'. '+Cap(and(f.what)):''}`}});
  const others=meals().filter(m=>m.id!==dr.id),L=layout(others.concat({...dr,id:'draft',days:d||0,pos:dr.pos??Infinity}).sort((a,b)=>(a.pos||0)-(b.pos||0))),at=L.at.draft;
  let t='';if(dr.items.length&&at){const o=L.on(at[0]).filter(m=>m.id!=='draft');if(o.length){const s=o.reduce((a,m)=>add5(a,macros(m)),v);t=`${dayName(at[0],1)} with ${o.map(m=>SLOT[m.slot].toLowerCase()).filter((x,i,a)=>a.indexOf(x)===i).join(' and ')}: ${N(s[0])} kcal, ${N(s[1])} g protein`}}
  $('sofar').hidden=!t;$('sofar').textContent=t;
  $('save').hidden=S.tab!=='build'||!dr.items.length;
  $('dlab').innerHTML=d?`${d} day${d>1?'s':''}<small>${at?esc(range(at)):''}</small>`:`0 days<small>${fr?'Not planned':'Week full'}</small>`;
  $('d-less').disabled=!d;$('d-more').disabled=d>=fr;
  $('b-save').textContent=d?(dr.id?'Save changes':'Add to week'):'Save for later';
  $('mname').placeholder=autoName(dr)||'Named from its ingredients';
}
function build(){
  $('btitle').textContent=dr.id?'Editing a meal':'Little Bowls';
  $('slots').innerHTML=Object.keys(SLOT).map(s=>`<button id="s-${s}" data-act="slot" data-v="${s}" aria-pressed="${dr.slot===s}">${SLOT[s]}</button>`).join('');
  for(const v of['bowl','plate'])$('v-'+v).setAttribute('aria-pressed',dr.vessel===v);
  $('mname').hidden=$('lname').hidden=!dr.items.length;if(document.activeElement!==$('mname'))$('mname').value=dr.name;
  $('items').innerHTML=dr.items.length?'<button class="mint" id="b-jump" data-act="jump" style="margin-bottom:12px">Add ingredients</button>'+dr.items.map((it,n)=>{const f=food(it.f,it);return `<div class="item">${pic(icon(f),50)}<div><strong>${esc(f.n)}</strong><span class="soft" id="k-${n}"></span></div><button class="x" id="x-${n}" data-act="rm" data-n="${n}" aria-label="Remove ${esc(f.n)}">×</button><div class="amt"><button class="sq" id="l-${n}" data-act="amt" data-n="${n}" data-d="-1" aria-label="Less">−</button><input id="q-${n}" inputmode="decimal" data-n="${n}" value="${+it.q.toFixed(2)}" aria-label="Amount of ${esc(f.n)}"><button class="sq" id="m-${n}" data-act="amt" data-n="${n}" data-d="1" aria-label="More">+</button><select id="u-${n}" data-n="${n}" aria-label="Unit">${[...f.m.map(m=>m.l),'g'].map(u=>`<option ${u===it.u?'selected':''}>${esc(u)}</option>`).join('')}</select><button class="ed" id="e-${n}" data-act="${f.share?'batch':'edit'}" data-id="${esc(it.f)}">${f.share?'Change':'Macros'}</button></div></div>`}).join('')+(dr.id?`<div class="two"><button class="plain" id="b-cancel" data-act="cancel">Discard changes</button><button class="plain" id="b-del" data-act="del">Delete meal</button></div>`:'<button class="plain" id="b-clear" data-act="cancel">Empty the '+dr.vessel+'</button>')
  :`<h2 style="font-size:21px;margin-bottom:10px">Start from an idea</h2><div class="ideas">${IDEA[dr.slot].map((a,n)=>`<button class="idea" id="i-${n}" data-act="idea" data-n="${n}">${pic(dish(a.map(x=>{const f=food(byName(x));return{f,g:f.q*f.m.find(m=>m.l===f.u).g}}),'bowl'),64)}<span>${esc(a.map(short).join(', '))}</span></button>`).join('')}</div>`;
  picker();live();
}
const batches=()=>['mixroast',...[...docs].filter(([id,d])=>d.k==='batch'&&id!=='mixroast').map(([id])=>id)].map(i=>food(i));
function picker(){
  const q=$('q').value.trim().toLowerCase(),mine=[...docs].filter(([id,d])=>d.k==='food'&&!id.startsWith('f-')).map(([id])=>food(id));
  const bat=batches(),on=id=>dr.items.some(i=>i.f===id),cell=f=>`<button id="g-${esc(f.id)}" data-act="pick" data-id="${esc(f.id)}" aria-pressed="${on(f.id)}">${pic(icon(f),54)}${esc(f.n)}</button>`;
  $('cats').hidden=!!q;
  if(q){
    const T=q.split(/\s+/),hit=f=>{const n=f.n.toLowerCase();return T.every(t=>n.includes(t))},sc=f=>{const n=f.n.toLowerCase();return (n.startsWith(T[0])?0:n.split(/[ ,]+/).some(x=>x.startsWith(T[0]))?40:90)+n.length};
    const A=[...mine,...bat,...[...CUR.keys()].filter(i=>i!=='mixroast').map(i=>food(i))].filter(hit),B=big?[...big.values()].filter(f=>!CUR.has(f.id)&&hit(f)).sort((a,b)=>sc(a)-sc(b)).slice(0,40):[];
    $('pick').innerHTML=(A.length?`<div class="grid" style="margin:10px 0">${A.map(cell).join('')}</div>`:'')+(B.length?`<h3>More from USDA</h3>`+B.map(f=>`<button class="hit" id="g-${f.id}" data-act="pick" data-id="${f.id}">${pic(icon(f),44)}<span>${on(f.id)?'<b>Added: </b>':''}${esc(f.n)}<small class="soft" style="display:block">${N(f.v[0])} kcal, ${N(f.v[1])} g protein per 100 g</small></span></button>`).join(''):!big?'<p class="soft" style="padding:10px 0">Loading the full food list.</p>':A.length?'':'<p style="padding:14px 0">No match. Try a simpler word, or make your own ingredient below.</p>');return;
  }
  const cs={pick:'Suggested',batch:'Batches',...(mine.length?{mine:'Yours'}:{}),...CATS};if(!cs[S.cat])S.cat='pick';
  $('cats').innerHTML=Object.entries(cs).map(([k,t])=>`<button id="c-${k}" data-act="cat" data-v="${k}" aria-pressed="${S.cat===k}">${t}</button>`).join('');
  const L=S.cat==='pick'?PICK[dr.slot].map(n=>food(byName(n))):S.cat==='mine'?mine:S.cat==='batch'?[]:[...CUR.values(),...mine].filter(f=>f.c===S.cat).map(f=>food(f.id));
  $('pick').innerHTML=S.cat==='batch'?`<p class="soft" style="margin-bottom:10px">Mini preps you scoop into meals. Change what is in one and every meal using it follows.</p>${bat.map(f=>`<div class="bat"><button class="hit" id="g-${esc(f.id)}" data-act="pick" data-id="${esc(f.id)}" aria-pressed="${on(f.id)}">${pic(icon(f),52)}<span><b>${on(f.id)?'Added: ':''}${esc(f.n)}</b><small class="soft" style="display:block">${esc(Cap(and(f.what)))}</small></span></button><button class="mint" id="bc-${esc(f.id)}" data-act="batch" data-id="${esc(f.id)}" aria-label="Change ${esc(f.n)}">Change</button></div>`).join('')}<button class="plain" id="newbatch" data-act="newbatch">Make a new batch</button>`:`<div class="grid">${L.map(cell).join('')}</div>`;
}
const mkItem=id=>{const f=food(id),u=f.u&&f.m.some(m=>m.l===f.u)?f.u:f.m[0]?.l||'g',q=u==='g'?100:f.q||1,it={f:id,q,u};if(!CUR.has(id)){const b=base(id);it.s=b.parts?{n:b.n,a:'batch',t:b.t,c:'veg',parts:b.parts,oil:b.oil||0,q:1,u:'cup'}:{n:f.n,a:f.a,t:f.t,c:f.c,v:f.v,m:f.m}}it.g=grams(it);return it};
const stepOf=u=>u==='g'?10:/^cup|avocado|bunch|block/.test(u)?.25:/tbsp|tsp|oz|scoop|serving|apple|banana/.test(u)?.5:1;

/* ---------- week ---------- */
const mealRow=(m,r)=>`<button class="row" id="w-${esc(m.id)}" data-act="open" data-id="${esc(m.id)}">${pic(dish(listOf(m),m.vessel),58)}<span><strong>${esc(nameOf(m))}</strong><small>${r?esc(r):SLOT[m.slot]}</small></span><small>${N(macros(m)[0])} kcal</small></button>`;
function week(){
  const M=meals(),L=layout(M),T=[...Array(7).keys()].map(d=>L.on(d).reduce((a,m)=>add5(a,macros(m)),Z)),act=T.filter((t,d)=>L.on(d).length);
  $('avg').textContent=!ready?'Opening your meals.':act.length?`Planned days average ${N(act.reduce((a,t)=>a+t[0],0)/act.length)} kcal and ${N(act.reduce((a,t)=>a+t[1],0)/act.length)} g protein.`:'Nothing planned yet. Start with breakfasts.';
  let h='<div class="week">'+T.map((_,d)=>`<button class="dn ${S.day===d?'on':''}" id="dn-${d}" data-act="day" data-d="${d}" aria-pressed="${S.day===d}" aria-label="${dayName(d,1)}">${dayName(d)}</button>`).join('');
  for(const s in SLOT){h+=`<div class="rl">${SLOT[s]}</div>`;for(let d=0;d<7;d++){const o=L.on(d,s);h+=o.length?`<button id="z-${s}-${d}" class="${S.day===d?'on':''}" data-act="day" data-d="${d}" aria-label="${dayName(d,1)} ${s}: ${esc(o.map(nameOf).join(', '))}">${pic(dish(listOf(o[0]),o[0].vessel),44)}${o.length>1?`<i>${o.length}</i>`:''}</button>`:`<button id="z-${s}-${d}" class="${S.day===d?'on':''}" data-act="fill" data-v="${s}" aria-label="Add ${s}"><span class="hole">+</span></button>`}}
  h+=`<div class="rl">kcal a day</div>`+T.map((t,d)=>`<button class="tot ${S.day===d?'on':''}" id="tt-${d}" data-act="day" data-d="${d}">${t[0]?N(t[0]):'0'}</button>`).join('')+'</div>';
  const o=L.on(S.day).sort((a,b)=>Object.keys(SLOT).indexOf(a.slot)-Object.keys(SLOT).indexOf(b.slot)),t=T[S.day];
  h+=`<div class="day"><h2>${dayName(S.day,1)}: ${N(t[0])} kcal</h2><div class="mac" style="margin:4px 0 12px">${macLine(t)}</div>${o.map(m=>mealRow(m,SLOT[m.slot]+', '+range(L.at[m.id]).toLowerCase().replace(/\b(mon|tue|wed|thu|fri|sat|sun)\b/g,x=>x[0].toUpperCase()+x.slice(1)))).join('')||'<p>Nothing planned this day.</p>'}</div>`;
  if(act.length)h+=`<button class="main" id="send" data-act="send" style="margin-top:14px">Send week to Wellfed</button>`;
  const open=['breakfast','lunch','dinner'].filter(s=>free(s)).concat(M.some(m=>m.slot==='snack'&&m.days)?[]:['snack']);
  if(open.length)h+=`<h3>Still open</h3><div class="two">${open.map((s,i)=>`<button class="${i||act.length?'mint':'main'}" id="o-${s}" data-act="fill" data-v="${s}">Add ${PL[s]}${s==='snack'?'':` (${free(s)} day${free(s)>1?'s':''})`}</button>`).join('')}</div>`;
  const B=need().filter(e=>e.f.share);
  if(B.length)h+=`<h3>This week's batches</h3><div class="half">${B.map(e=>`<button class="row" id="wb-${esc(e.f.id)}" data-act="batch" data-id="${esc(e.f.id)}">${pic(icon(e.f),58)}<span><strong>${esc(e.f.n)}</strong><small>${esc(Cap(and(e.f.what)))}</small></span><small>Change</small></button>`).join('')}</div>`;
  const later=M.filter(m=>!L.at[m.id]);
  if(later.length)h+=`<h3>Saved for later</h3><div class="half">${later.map(m=>mealRow(m)).join('')}</div><p class="soft">Open one to give it days this week.</p>`;
  h+=`<h3>Week settings</h3><div class="two"><label style="display:flex;align-items:center;gap:10px">First day <select id="first" style="width:auto">${DAY.map((d,i)=>`<option value="${i}" ${plan0().start===i?'selected':''}>${d}</option>`).join('')}</select></label>${M.some(m=>m.days)?'<button class="plain" id="newweek" data-act="newweek">Start a new week</button>':''}</div>`;
  $('week').innerHTML=h;
}

/* ---------- prep ---------- */
const need=()=>{const M=meals(),L=layout(M),by=new Map;for(const m of M){const a=L.at[m.id];if(!a)continue;const n=a[1]-a[0];for(const i of m.items){const e=by.get(i.f)||{f:food(i.f,i),g:0,use:[]};e.g+=grams(i)*n;e.use.push(`${n} × ${amt(i.q,i.u)}`);by.set(i.f,e)}}return[...by.values()].filter(e=>e.g>0)};
const isDone=(k,g)=>Math.abs((plan0().done?.[k]??-9)-Math.round(g))<2;
const inside=(e)=>e.f.share.map(x=>({f:x.f,g:x.k*e.g}));
const groups=E=>Object.entries(CATS).map(([c,t])=>[t,E.filter(e=>e.f.c===c)]).filter(([,l])=>l.length);
function prep(){
  const M=meals(),L=layout(M),P=M.filter(m=>L.at[m.id]),all=need(),B=all.filter(e=>e.f.share),E=all.filter(e=>!e.f.share),cnt=Object.keys(SLOT).map(s=>[s,P.filter(m=>m.slot===s).reduce((a,m)=>a+L.at[m.id][1]-L.at[m.id][0],0)]).filter(x=>x[1]);
  $('pfor').textContent=cnt.length?'For '+cnt.map(([s,n])=>`${n} ${n>1?PL[s]:s}`).join(', ')+'.':'Add a meal to the week and its ingredients add up here.';
  for(const v of['list','meal'])$('p-'+v).setAttribute('aria-pressed',S.prep===v);
  if(!P.length){$('prep').innerHTML='<button class="main" id="go" data-act="tab" data-v="build">Build a meal</button>';return}
  if(S.prep==='meal'){$('prep').innerHTML=P.map(m=>{const n=L.at[m.id][1]-L.at[m.id][0],v=macros(m);return `<div class="card">${pic(dish(listOf(m),m.vessel),84)}<div><strong>${esc(nameOf(m))}</strong><p class="soft">${n} container${n>1?'s':''}, ${N(v[0])} kcal and ${N(v[1])} g protein in each</p><ul>${m.items.map(i=>{const g=grams(i);const f=food(i.f,i),b=f.share&&B.find(e=>e.f.id===f.id),n=b&&b.g/g;return `<li>${esc(short(f.n))}: ${b?(Math.abs(n-Math.round(n))<.02?(n<1.5?'the whole batch':`1/${Math.round(n)} of the batch`):`${N(100/n)}% of the batch`)+` (${esc(amt(i.q,i.u))} before cooking)`:esc(amt(i.q,i.u))+(i.u==='g'?'':` (${w(g)})`)}</li>`}).join('')}</ul></div></div>`}).join('');return}
  $('prep').innerHTML=`<button class="mint" id="copy" data-act="copy">Copy list</button>${B.length?`<h3>Batches to make</h3><div class="blist">${B.map(e=>`<div class="batch"><div class="bh">${pic(icon(e.f),64)}<div><strong>${esc(e.f.n)}</strong><p class="soft">${w(e.g)} before cooking, for ${esc(e.use.join(', '))}</p></div><button class="plain" id="pb-${esc(e.f.id)}" data-act="batch" data-id="${esc(e.f.id)}" aria-label="Change ${esc(e.f.n)}">Change</button></div>${inside(e).map(x=>{const k=e.f.id+'_'+x.f.id;return `<label class="chk"><input type="checkbox" id="k-${esc(k)}" data-id="${esc(k)}" data-g="${x.g}" ${isDone(k,x.g)?'checked':''}>${pic(icon(x.f),40)}<span><strong>${esc(short(x.f.n))}: ${esc(total(x.f,x.g))}</strong></span></label>`}).join('')}</div>`).join('')}</div>`:''}<div id="plist">${groups(E).map(([t,l])=>`<div><h3>${t}</h3>${l.map(e=>`<label class="chk"><input type="checkbox" id="k-${esc(e.f.id)}" data-id="${esc(e.f.id)}" data-g="${e.g}" ${isDone(e.f.id,e.g)?'checked':''}>${pic(icon(e.f),48)}<span><strong>${esc(short(e.f.n))}: ${esc(total(e.f,e.g))}</strong>${made(e.f,e.g)?`<small>${esc(made(e.f,e.g))}</small>`:''}<small>${esc(e.use.join(', '))}</small>${B.flatMap(b=>inside(b).filter(x=>x.f.id===e.f.id).map(x=>`<small>Plus ${w(x.g)} in ${esc(b.f.n)}</small>`)).join('')}</span></label>`).join('')}</div>`).join('')}</div><p class="soft src">Cooked grains, beans, fish and meat are converted to dry or raw amounts from USDA values, so treat those as close estimates.</p>`;
}
function render(){
  const f=document.activeElement?.id,c=document.activeElement?.selectionStart;
  for(const t of['build','week','prep']){$('t-'+t).hidden=S.tab!==t;$('n-'+t).setAttribute('aria-pressed',S.tab===t)}
  $('save').hidden=true;({build,week,prep})[S.tab]();
  if(f&&document.activeElement?.id!==f&&$(f)){$(f).focus({preventScroll:true});try{if(c!=null)$(f).setSelectionRange(c,c)}catch{}}
  keep();
}
const keep=()=>{try{localStorage.setItem(DRAFT,JSON.stringify(dr))}catch{}};
function toast(t,u){clearTimeout(toastT);undo=u;$('toast').innerHTML=`<span style="padding:6px 10px 6px 0">${esc(t)}</span>${u?'<button id="undo" data-act="undo">Undo</button>':''}`;$('toast').hidden=false;toastT=setTimeout(()=>$('toast').hidden=true,u?8000:4000)}
const go=t=>{$('toast').hidden=true;S.tab=t;render();scrollTo(0,0)};

/* ---------- ingredient editor ---------- */
const FL=[['kcal','Calories'],['p','Protein, g'],['c','Carbs, g'],['f','Fat, g'],['b','Fiber, g']],num=s=>{const n=parseFloat(String(s).replace(',','.'));return n>=0&&isFinite(n)?n:NaN},r1=n=>+n.toFixed(1);
const PICS=[['powder','cream'],['milk','white'],['oil','yellow'],['cream','white'],['cream','brown'],['oat','oat'],['rice','white'],['noodle','tan'],['bread','tan'],['bean','brown'],['cube','cream'],['leaf','green'],['roast','orange'],['strip','red'],['coin','orange'],['berry','purple'],['crescent','red'],['nut','brown'],['seed','deep'],['fish','pink'],['meat','oat'],['egg','yellow'],['spice','brown']];
function openForm(f){
  form=f;const n=f.nw,F=(id,l,v,x='')=>`<label for="${id}">${l}<input id="${id}" inputmode="decimal" value="${esc(v)}" ${x}></label>`;
  $('dlg').innerHTML=`<form id="form" novalidate><button type="button" class="x" id="fx" data-act="close" aria-label="Close">×</button><h2 id="dt">${n?'New ingredient':'Macros for '+esc(short(f.n))}</h2><p class="soft">${n?'Copy the numbers from the label.':'Type what your label says. It is saved for every meal that uses this ingredient.'}</p>
  <label for="e-name">Name<input id="e-name" maxlength="50" autocomplete="off" value="${esc(f.n)}"></label>${F('e-serv','Serving size, g',f.serv)}<div class="f5">${FL.map(([k,l],i)=>F('e-'+k,l,f.vals[i])).join('')}</div><p class="hint" id="e-hint" hidden></p>
  ${n||f.custom?`<label for="e-cat">Prep list group<select id="e-cat">${Object.entries(CATS).map(([k,t])=>`<option value="${k}" ${k===f.c?'selected':''}>${t}</option>`).join('')}</select></label><fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:800;margin-bottom:6px;padding:0">Picture</legend><div class="arts">${PICS.map(([a,t],i)=>`<label><input type="radio" name="art" value="${i}" aria-label="Picture ${i+1}" ${i===f.art?'checked':''}><span>${pic(icon({a,t:TINT[t]}),44)}</span></label>`).join('')}</div></fieldset>`:''}
  <p class="err" id="err" role="alert" hidden></p><div class="two"><button class="main" id="e-save" style="flex:1">${n?'Add ingredient':'Save macros'}</button>${f.own?'<button type="button" class="plain" id="e-reset" data-act="reset">Back to USDA</button>':''}${f.custom?'<button type="button" class="plain" id="e-del" data-act="delfood">Delete</button>':''}</div></form>`;
  if(!$('dlg').open)$('dlg').showModal();hint();
}
const readForm=()=>({...form,n:$('e-name').value,serv:$('e-serv').value,vals:FL.map(([k])=>$('e-'+k).value),c:$('e-cat')?.value||form.c,art:+($('form').elements.art?.value??form.art)});
const hint=()=>{const f=readForm(),[k,p,c,fa]=f.vals.map(num),s=4*p+4*c+9*fa,bad=k>=0&&s>=0&&Math.abs(k-s)>Math.max(25,k*.25);$('e-hint').hidden=!bad;$('e-hint').textContent=bad?`Protein, carbs and fat add up to about ${N(s)} kcal. Worth a second look at the label, though high-fiber foods can differ.`:''};
const err=t=>{$('err').textContent=t;$('err').hidden=false};
async function saveFood(){
  const f=readForm(),sv=num(f.serv),V=f.vals.map(x=>x.trim()===''?0:num(x));f.n=f.n.trim();
  if(!f.n)return err('Add a name first.');if(!(sv>0))return err('Add the serving size in grams.');if(V.some(isNaN))return err('Use numbers for the macros.');if(V[1]+V[2]+V[3]>sv*1.05)return err('Protein, carbs and fat weigh more than the serving. Check the serving size.');
  const v=V.map(x=>+(x*100/sv).toFixed(3));let id=f.id;
  if(f.nw||f.custom){id=id||'c-'+uid();const [a,t]=PICS[f.art]||PICS[0];if(!await write(id,{k:'food',n:f.n,a,t:TINT[t],c:f.c,v,m:[{g:sv,l:'serving'}],art:f.art}))return;if(f.nw)dr.items.push(mkItem(id))}
  else{const b=base(id,dr.items.find(i=>i.f===id)),o=b.m,m=o.some(x=>Math.abs(x.g-sv)<.6)?o:o[0]?.l==='scoop'?[{g:sv,l:'scoop'},...o.slice(1)]:[...o,{g:sv,l:'label serving'}];if(!await write('f-'+id,{k:'food',n:f.n,v,m}))return}
  $('dlg').close();render();toast(f.nw?'Ingredient added':'Macros saved');
}

/* ---------- batch editor ---------- */
const sigOf=c=>c.parts.map(p=>p.f+':'+p.p).sort().join()+'/'+(c.oil||0);
const comboName=c=>Cap(and(c.parts.map(p=>short(food(p.f,p).n).toLowerCase())));
function openBatch(f){form=f;
  $('dlg').innerHTML=`<form id="form" novalidate><button type="button" class="x" id="fx" data-act="close" aria-label="Close">×</button><h2 id="dt">${f.id?esc(f.n):'New batch'}</h2>
  <div class="bprev"><img id="b-pic" width="96" height="96" alt=""><p id="b-sum" role="status"></p></div>
  <label for="b-name">Name<input id="b-name" maxlength="40" autocomplete="off" placeholder="Roasted veggies, bean salad" value="${esc(f.n)}"></label>
  <div id="b-combos"></div><div id="b-parts"></div><div><p style="font-weight:800;margin-bottom:6px" id="b-ol">Cooked with olive oil, per cup</p><div class="seg" role="group" aria-labelledby="b-ol" style="background:var(--butter)">${[0,1,2].map(o=>`<button type="button" id="b-o${o}" data-act="boil" data-n="${o}">${o?o+' tsp':'None'}</button>`).join('')}</div></div>
  <div><label for="b-q">Add to the batch<input id="b-q" type="search" autocomplete="off" placeholder="Search foods" value="${esc(f.q||'')}"></label><div class="grid" id="b-pick" style="margin-top:10px"></div></div>
  <p class="err" id="err" role="alert" hidden></p><div class="two bfoot"><button class="main" id="b-ok" style="flex:1">Save batch</button>${f.id&&f.id!=='mixroast'?'<button type="button" class="plain" id="b-delb" data-act="delbatch">Delete</button>':''}</div></form>`;
  if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;drawBatch();bpick();loadBig().then(()=>form?.kind==='batch'&&$('b-q')?.value&&bpick())}
function drawBatch(){
  const F=form,x=mixUp({id:F.id||'new',a:'batch',c:'veg',t:TINT.orange,parts:F.parts,oil:F.oil}),W=F.parts.reduce((a,p)=>a+p.p,0),c=x.m[0].g/100,e=F.id&&need().find(e=>e.f.id===F.id);
  $('b-pic').src=dish(F.parts.length?[{f:x,g:100}]:[],'plate');
  $('b-sum').innerHTML=F.parts.length?`<b>${N(x.v[0]*c)} kcal a cup</b><br>${N(x.v[1]*c)} g protein, ${N(x.v[2]*c)} g carbs, ${N(x.v[3]*c)} g fat, ${N(x.v[4]*c)} g fiber${e?`<br>In this week's plan: ${esc(e.use.join(', '))}`:''}`:'Pick what goes in it.';
  $('b-parts').innerHTML=F.parts.map((p,n)=>{const f=food(p.f,p);return `<div class="bp">${pic(icon(f),40)}<span><b>${esc(short(f.n))}</b><small class="soft" style="display:block">${N(p.p/W*100)}% by weight</small></span><button type="button" class="sq" id="bl-${n}" data-act="bpart" data-n="${n}" data-d="-1" aria-label="${p.p>1?'Less':'Remove'} ${esc(short(f.n))}">${p.p>1?'−':'×'}</button><button type="button" class="sq" id="bm-${n}" data-act="bpart" data-n="${n}" data-d="1" aria-label="More ${esc(short(f.n))}">+</button></div>`}).join('');
  for(const o of[0,1,2])$('b-o'+o).setAttribute('aria-pressed',(F.oil||0)===o);
  const cs=[...(F.past||[]),...(F.id==='mixroast'?COMBOS:[])].filter((c,i,a)=>sigOf(c)!==sigOf(F)&&a.findIndex(y=>sigOf(y)===sigOf(c))===i).slice(0,8);F.cs=cs;
  $('b-combos').innerHTML=cs.length?`<p style="font-weight:800;margin-bottom:6px">Swap to</p><div class="swap">${cs.map((c,i)=>`<button type="button" class="hit" id="bs-${i}" data-act="bcombo" data-n="${i}">${pic(icon(mixUp({a:'batch',t:TINT.orange,...c})),44)}<span>${esc(comboName(c))}${c.oil?`, ${c.oil} tsp oil a cup`:''}</span></button>`).join('')}</div>`:'';
}
function bpick(){const q=$('b-q').value.trim().toLowerCase(),T=q.split(/\s+/),hit=f=>T.every(t=>f.n.toLowerCase().includes(t)),mine=[...docs].filter(([id,d])=>d.k==='food'&&!id.startsWith('f-')).map(([id])=>food(id));
  const L=q?[...[...CUR.keys()].filter(i=>i!=='mixroast').map(i=>food(i)),...mine,...(big?[...big.values()].filter(f=>!CUR.has(f.id)).sort((a,b)=>a.n.length-b.n.length):[])].filter(hit).slice(0,24):BPICK.map(n=>food(byName(n)));
  $('b-pick').innerHTML=L.map(f=>`<button type="button" id="ba-${esc(f.id)}" data-act="badd" data-id="${esc(f.id)}" aria-pressed="${form.parts.some(p=>p.f===f.id)}">${pic(icon(f),46)}${esc(q?f.n:short(f.n))}</button>`).join('')||'<p style="grid-column:1/-1">No match. Try a simpler word.</p>'}
const redraw=()=>{const f=document.activeElement?.id;drawBatch();bpick();if(f&&document.activeElement?.id!==f)$(f)?.focus({preventScroll:true})};
async function saveBatch(){const F=form,n=$('b-name').value.trim();if(!n)return err('Add a name first.');if(!F.parts.length)return err('Add at least one ingredient.');
  const now={parts:F.parts,oil:F.oil||0},past=[now,...(F.past||[])].filter((c,i,a)=>a.findIndex(y=>sigOf(y)===sigOf(c))===i).slice(0,9),id=F.id||'b-'+uid(),isNew=!F.id;
  if(!await write(id,{k:'batch',n,...now,past}))return;$('dlg').close();if(isNew&&S.tab==='build'){dr.items.push(mkItem(id));pop()}render();toast(isNew?n+' added':n+': '+and(food(id).what))}

/* ---------- send the week to Wellfed ---------- */
const isoDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
/* The plan only knows weekdays, so sending asks which calendar week. n = 0 is the week that contains today. */
const weekDates=n=>{const t=new Date(),back=(t.getDay()-plan0().start+7)%7;return[...Array(7).keys()].map(i=>new Date(t.getFullYear(),t.getMonth(),t.getDate()-back+n*7+i))};
const sayDay=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
const weekItems=n=>{const L=layout(meals()),t1=x=>+x.toFixed(1);return weekDates(n).map((d,i)=>({d,kcal:L.on(i).reduce((a,m)=>a+macros(m)[0],0),items:Object.keys(SLOT).flatMap(s=>L.on(i,s)).map(m=>{const v=macros(m),date=isoDay(d);return{id:planId(date,m.id),date,meal:SLOT[m.slot],name:nameOf(m),kcal:Math.round(v[0]),protein:t1(v[1]),carbs:t1(v[2]),fat:t1(v[3])}})}))};
function openSend(n){form={kind:'send',n};const W=weekItems(n),c=W.reduce((a,x)=>a+x.items.length,0);
  $('dlg').innerHTML=`<form id="form" novalidate><button type="button" class="x" id="fx" data-act="close" aria-label="Close">×</button><h2 id="dt">Send to Wellfed</h2><p>These show up in Wellfed as planned. They count toward a day once you log them there.</p>
  <div class="seg" role="group" aria-label="Which week" style="background:var(--butter)">${[0,1].map(k=>{const D=weekDates(k);return `<button type="button" id="sw-${k}" data-act="sendweek" data-n="${k}" aria-pressed="${n===k}">${k?'Next week':'This week'}<small style="display:block;font-weight:500">${sayDay(D[0])} to ${sayDay(D[6])}</small></button>`}).join('')}</div>
  <div>${W.map(({d,kcal,items})=>`<p style="display:flex;justify-content:space-between;gap:12px;padding:5px 0"><b>${DAY[d.getDay()].slice(0,3)}, ${sayDay(d)}</b><span class="soft">${items.length?`${items.length} meal${items.length>1?'s':''}, ${N(kcal)} kcal`:'Nothing planned'}</span></p>`).join('')}</div>
  <p class="soft">Sending again replaces the plan for that week. Meals you already logged stay logged.</p><p class="err" id="err" role="alert" hidden></p><button class="main" id="s-go">Send ${c} meal${c>1?'s':''}</button></form>`;
  if(!$('dlg').open)$('dlg').showModal()}
async function sendWeek(){const W=weekItems(form.n),items=W.flatMap(x=>x.items),b=$('s-go');b.disabled=true;
  try{await sendPlan(supabase,db.userId,isoDay(W[0].d),isoDay(W[6].d),items)}catch(e){console.error(e);if($('s-go')===b){b.disabled=false;err('That did not send. Check your connection and try again.')}return}
  if($('s-go')!==b)return toast('Week sent to Wellfed');
  $('form').innerHTML=`<button type="button" class="x" id="fx" data-act="close" aria-label="Close">×</button><h2 id="dt">Sent to Wellfed</h2><p role="status">${items.length} meal${items.length>1?'s':''} planned for ${sayDay(W[0].d)} to ${sayDay(W[6].d)}. Each day's meals are waiting on Today in Wellfed.</p><a class="main" id="s-open" href="/well-fed/#today" style="display:grid;place-items:center;min-height:50px;border-radius:25px;font-weight:700;text-decoration:none">Open Wellfed</a>`;$('s-open').focus()}

/* ---------- actions ---------- */
const pop=()=>{$('dish').classList.remove('pop');void $('dish').offsetWidth;$('dish').classList.add('pop')};
const ACT={
  send:()=>openSend(0),sendweek:b=>{openSend(+b.dataset.n);$('sw-'+b.dataset.n).focus()},
  batch:b=>{const id=b.dataset.id,it=dr.items.find(i=>i.f===id),x=clean(base(id,it));openBatch({kind:'batch',id,n:x.n,parts:x.parts,oil:x.oil||0,past:x.past||[]})},
  newbatch:()=>openBatch({kind:'batch',n:'',parts:[],oil:0,past:[]}),
  bpart:b=>{const n=+b.dataset.n,p=form.parts[n];p.p=Math.min(9,p.p+ +b.dataset.d);if(p.p<1)form.parts.splice(n,1);redraw()},
  badd:b=>{const id=b.dataset.id,n=form.parts.findIndex(p=>p.f===id);if(n>=0)form.parts.splice(n,1);else{const f=food(id);form.parts.push({f:id,p:1,...(CUR.has(id)?{}:{s:clean({n:f.n,a:f.a,t:f.t,c:f.c,v:f.v,m:f.m})})})}$('err').hidden=true;redraw()},
  boil:b=>{form.oil=+b.dataset.n;redraw()},bcombo:b=>{const c=clean(form.cs[b.dataset.n]);form.parts=c.parts;form.oil=c.oil||0;redraw();$('dlg').scrollTop=0},
  delbatch:async b=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good';return err('Meals that already use it keep the version they were built with.')}const id=form.id;if(await write(id,null)){$('dlg').close();render()}},
  tab:b=>go(b.dataset.v),slot:b=>{dr.slot=b.dataset.v;dr.days=null;S.cat='pick';render()},vessel:b=>{dr.vessel=b.dataset.v;render()},
  cat:b=>{S.cat=b.dataset.v;picker();$('c-'+S.cat)?.focus({preventScroll:true})},
  pick:b=>{const id=b.dataset.id,n=dr.items.findIndex(i=>i.f===id),f=food(id);if(n>=0){const old=dr.items.splice(n,1)[0];render();toast(short(f.n)+' removed',()=>{dr.items.splice(n,0,old);render()})}else{dr.items.push(mkItem(id));render();pop();toast(`${short(f.n)} added: ${amt(dr.items.at(-1).q,dr.items.at(-1).u)}`)}},
  rm:b=>{const n=+b.dataset.n,old=dr.items.splice(n,1)[0];render();toast(short(food(old.f,old).n)+' removed',()=>{dr.items.splice(n,0,old);render()})},
  amt:b=>{const it=dr.items[b.dataset.n],s=stepOf(it.u);it.q=Math.max(s,+((Math.round(it.q/s)+ +b.dataset.d)*s).toFixed(2));it.g=grams(it);$('q-'+b.dataset.n).value=it.q;live();keep()},
  idea:b=>{dr.items=IDEA[dr.slot][b.dataset.n].map(n=>mkItem(byName(n)));render();pop()},
  days:b=>{dr.days=Math.max(0,drDays()+ +b.dataset.n);live();keep()},
  save:async b=>{b.disabled=true;const d=drDays(),id=dr.id||'m-'+uid(),was=dr,ok=await write(id,{k:'meal',slot:dr.slot,name:dr.name.trim(),vessel:dr.vessel,days:d,items:dr.items.map(i=>({...i,g:grams(i)})),pos:dr.pos||Date.now()});b.disabled=false;if(!ok)return;
    const a=layout(meals()).at[id],nm=nameOf(was);dr=blank(['breakfast','lunch','dinner','snack'].find(s=>free(s))||'snack');S.cat='pick';$('q').value='';if(a)S.day=a[0];go('week');toast(a?`${nm}: ${range(a).toLowerCase()==='all week'?'all week':range(a)}`:`${nm} saved for later`)},
  cancel:()=>{const old=dr;dr=blank(dr.slot);render();if(!old.id)toast('Emptied',()=>{dr=old;render()})},
  del:async()=>{const id=dr.id,d=docs.get(id);if(!d)return;if(await write(id,null)){dr=blank(dr.slot);go('week');toast('Meal deleted',()=>write(id,d))}},
  open:b=>{const m=docs.get(b.dataset.id);if(!m)return;dr=clean({...m,id:b.dataset.id,days:m.days||null});go('build')},
  fill:b=>{const s=b.dataset.v;dr=dr.items.length&&!dr.id?{...dr,slot:s,days:null}:blank(s);S.cat='pick';go('build')},
  day:b=>{S.day=+b.dataset.d;render()},prep:b=>{S.prep=b.dataset.v;render()},
  newweek:async()=>{const M=meals().filter(m=>m.days),p=plan0();const put=(m,days)=>{const {id,...d}=m;return write(id,{...d,days})};await Promise.all([...M.map(m=>put(m,0)),write('plan',{...p,done:{}})]);toast('Week cleared. Your meals are saved for later.',()=>{M.forEach(m=>put(m,m.days));write('plan',p)})},
  edit:b=>{const it=dr.items.find(i=>i.f===b.dataset.id),f=food(b.dataset.id,it),cu=docs.get(f.id)?.k==='food',m=f.m.find(m=>m.l==='label serving')||f.m[0],sv=m?.l==='cup'&&!f.own?100:m?.g||100;openForm({id:f.id,n:f.n,serv:r1(sv),vals:f.v.map(x=>r1(x*sv/100)),c:f.c,own:f.own,custom:cu,art:docs.get(f.id)?.art||0})},
  newfood:()=>openForm({nw:true,n:$('q').value.trim(),serv:'',vals:['','','','',''],c:'protein',art:0}),
  close:()=>$('dlg').close(),jump:()=>$('add').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}),
  reset:async()=>{const id='f-'+form.id,d=docs.get(id);if(await write(id,null)){$('dlg').close();render();toast('Back to USDA values',()=>write(id,d))}},
  delfood:async b=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Delete for good';return err('Meals that already use it keep their numbers.')}const id=form.id;if(await write(id,null)){$('dlg').close();render()}},
  undo:()=>{$('toast').hidden=true;undo?.()},
  copy:async()=>{const all=need(),line=(f,g)=>`- ${short(f.n)}: ${total(f,g)}`,t='Prep list\n'+all.filter(e=>e.f.share).map(e=>`\n${e.f.n} (batch)\n`+inside(e).map(x=>line(x.f,x.g)).join('\n')+'\n').join('')+groups(all.filter(e=>!e.f.share)).map(([t,l])=>`\n${t}\n`+l.map(e=>line(e.f,e.g)).join('\n')).join('\n');try{await navigator.clipboard.writeText(t);toast('Copied. Paste it into a note or message.')}catch{toast('Copying was blocked in this browser.')}}
};
document.addEventListener('click',e=>{if(e.target===$('dlg')){const r=$('dlg').getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right||e.clientY>r.bottom)$('dlg').close();return}const b=e.target.closest('[data-act]');if(b)ACT[b.dataset.act](b)});
$('items').addEventListener('input',e=>{const it=dr.items[e.target.dataset.n];if(!it||e.target.tagName!=='INPUT')return;const q=num(e.target.value);if(q>=0){it.q=q;it.g=grams(it);live();keep()}});
$('items').addEventListener('change',e=>{const it=dr.items[e.target.dataset.n];if(!it)return;if(e.target.tagName==='SELECT'){const g=grams(it),f=food(it.f,it),m=f.m.find(m=>m.l===e.target.value);it.u=e.target.value;it.q=m?+(g/m.g).toFixed(2):Math.round(g);it.g=grams(it);$('q-'+e.target.dataset.n).value=it.q;live();keep()}else e.target.value=+it.q.toFixed(2)});
$('mname').addEventListener('input',e=>{dr.name=e.target.value;keep()});
$('q').addEventListener('focus',loadBig);$('q').addEventListener('input',()=>{loadBig();picker()});
$('week').addEventListener('change',e=>{if(e.target.id==='first')write('plan',{...plan0(),start:+e.target.value})});
$('prep').addEventListener('change',e=>{const id=e.target.dataset.id;if(!id)return;const p=plan0(),done={...p.done};e.target.checked?done[id]=Math.round(+e.target.dataset.g):delete done[id];write('plan',{...p,done})});
$('dlg').addEventListener('submit',e=>{e.preventDefault();({batch:saveBatch,send:sendWeek}[form?.kind]||saveFood)()});
$('dlg').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='b-q')e.preventDefault()});
$('dlg').addEventListener('input',e=>{if(form?.kind==='send')return;if(form?.kind==='batch'){if(e.target.id==='b-name')form.n=e.target.value;if(e.target.id==='b-q'){form.q=e.target.value;bpick()}return}if(e.target.id==='e-serv'&&!form.nw&&!form.typed){const g=num(e.target.value),f=food(form.id,dr.items.find(i=>i.f===form.id));if(g>0)FL.forEach(([k],i)=>$('e-'+k).value=r1(f.v[i]*g/100))}else if(/^e-(kcal|[pcfb])$/.test(e.target.id))form.typed=true;hint()});
$('dlg').addEventListener('close',()=>{form=null});
try{const x=JSON.parse(localStorage.getItem(DRAFT));if(x&&SLOT[x.slot]&&Array.isArray(x.items)&&x.items.every(i=>i&&i.f&&i.q>=0))dr={...blank(x.slot),...x}}catch{}
render();connect();
}
