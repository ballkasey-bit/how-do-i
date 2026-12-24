// Six ideas a day, each from a different subject. Every one is just a search.
export const IDEAS = [
  ['tie a bowline knot', 'fix a flat bike tire', 'build a robot', 'make a wooden toy', 'adjust bike brakes', 'use an Arduino', 'build a planter box', 'fix a squeaky door'],
  ['draw a horse', 'draw a dragon', 'draw in 3D', 'draw a cute cat', 'draw a castle', 'draw a face', 'draw Santa', 'draw a car'],
  ['bake chocolate chip cookies', 'make pizza dough', 'bake bread', 'make pancakes', 'make a mug cake', 'bake cinnamon rolls', 'make brownies', 'make lemonade'],
  ['solve a Rubik’s cube', 'solve a cube faster', 'win at chess', 'do a card trick', 'shuffle cards', 'juggle three balls', 'do a yo-yo trick', 'solve a sudoku'],
  ['fold an origami dragon', 'make a paper airplane fly far', 'crochet a flower', 'make a friendship bracelet', 'knit a hat', 'sew a pouch', 'make a pop up card', 'make polymer clay charms'],
  ['play piano', 'play ukulele', 'play guitar', 'read piano notes', 'tune a guitar', 'play Jingle Bells', 'sing better', 'play drums'],
  ['train a puppy', 'teach a dog a trick', 'grow tomatoes', 'grow strawberries', 'start seeds indoors', 'make compost', 'set up a fish tank', 'care for a snake'],
  ['learn how rockets work', 'learn about black holes', 'learn about dinosaurs', 'learn about deep sea animals', 'learn about volcanoes', 'learn how engines work', 'learn about spiders', 'learn how the space station works'],
  ['make a video game', 'learn fractions', 'code a snake game', 'learn sign language', 'learn about ancient Egypt', 'learn long division', 'learn about maps', 'take better notes'],
  ['make a stop motion animation', 'paint with watercolor', 'paint a sunset', 'do hand lettering', 'take better photos', 'do a cartwheel', 'dribble a soccer ball', 'shoot a basketball'],
];
export const dayNumber = d => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
export function ideasFor(date, works, n = 6) {
  const out = [], g = IDEAS.length, start = dayNumber(date) * n, all = g * IDEAS[0].length;
  for (let k = 0; k < all && out.length < n; k++) {
    const i = start + k, idea = IDEAS[i % g][Math.floor(i / g) % IDEAS[i % g].length];
    if (!out.includes(idea) && works(idea)) out.push(idea);
  }
  return out;
}
