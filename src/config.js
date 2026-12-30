// [key, label, default, type/min, max, step]
export const SCHEMA = [
  ['Opening and sound', [
    ['gate', 'First screen', 'This work uses your camera.\nYour face will move a sculpture of someone photographed for a British book in 1868.\nNear the end, a program on this device will guess your age, gender and mood.\nYour picture stays on this device. Nothing is recorded or sent.', 'text'],
    ['openSecs', 'Opening length in seconds (0 is off)', 80, 0, 180, 1], ['sound', 'Sound', true, 'bool'], ['volume', 'Volume', .6, 0, 1, .01], ['shadow', 'Shadow around the visitor’s face', .85, 0, 1, .01], ['journey', 'How much the music builds and darkens', 1, 0, 1, .01],
    ['opening', 'Opening words. One line for each of the ten steps, / breaks a line', 'London, 1868.\nThe British government publishes a book. / It is called The People of India.\nPeople in India rose against British rule in 1857. / Britain now wanted pictures of those it ruled.\nUnder each photograph, the book printed a label. / A tribe, a caste, a type.\nThese are 36 of the people in it.\nThe book prints the names of its photographers. / Of these 36 people, it names two.\nStand where they stood. / The book says some were detained until the photographer came.\nNow we point a camera at them again. / That technology allows this does not make it right.\nNone of them could agree to this. / So we begin by taking the labels away.\nWe do it to look again, / with them at the centre.', 'text']]],
  ['Timing (seconds)', [
    ['arrive', 'Noticing', 1.2, .2, 6, .1], ['mirrorIn', 'Mirror fades in', 3.5, .5, 12, .1],
    ['mirrorHold', 'Own face held', 13, 0, 40, .5], ['dissolve', 'Transformation', 11, 2, 40, .5],
    ['settle', 'Stillness after', 3, 0, 15, .5], ['promptMin', 'Prompt shown min', 2.6, 1, 10, .1],
    ['promptMax', 'Prompt gives up', 10, 3, 40, 1], ['fade', 'Text fade', 1.8, .3, 8, .1],
    ['lineGap', 'Between lines', 3.2, .5, 12, .1], ['recordHold', 'Label held', 10, 1, 40, 1], ['unlabel', 'Label struck out', 6, 1, 20, .5],
    ['turnHold', 'Ending held', 6, 1, 60, 1], ['readTime', 'Each line of history', 7.5, 3, 15, .5], ['giveBack', 'Return to own face (0 is off)', 14, 0, 40, .5], ['askTime', 'Each closing question', 9, 4, 20, .5], ['holdTime', 'Hold still for', 7, 3, 20, .5], ['chooseMax', 'Choosing gives up', 20, 8, 60, 1], ['refuseMax', 'Head-shake gives up', 14, 5, 60, 1], ['crowdTime', 'Each line in the crowd', 6, 3, 15, .5], ['leave', 'Absence allowed', 2.5, .5, 12, .1],
    ['depart', 'Joining the sea', 8, 1, 30, .5]]],
  ['Head', [
    ['material', 'Material', 'clay', ['clay', 'dust']], ['headSize', 'Size', .74, .3, 1.3, .01],
    ['tone', 'Colour', '#b5714a', 'color'], ['shade', 'Shadow colour', '#120a08', 'color'],
    ['dustSize', 'Dust size', 1.6, .5, 6, .1], ['edge', 'Dissolve grain', 60, 8, 200, 1],
    ['breath', 'Breathing', .7, 0, 2, .05], ['detail', 'Surface detail', 1, 0, 3, .05]]],
  ['Light', [
    ['key', 'Key strength', 1.05, 0, 2, .01], ['keyAngle', 'Key direction', -48, -180, 180, 1],
    ['keyHeight', 'Key height', 38, -60, 90, 1], ['wrap', 'Softness', .16, 0, 1, .01],
    ['fill', 'Fill', .17, 0, .6, .01], ['rim', 'Edge light', .34, 0, 1.5, .01],
    ['ao', 'Crease depth', 1, 0, 2, .01], ['gloss', 'Sheen', .15, 0, .8, .01], ['glow', 'Warmth in shadow', .2, 0, 2, .05], ['beam', 'Light in the air', 1, 0, 2.5, .01], ['shadows', 'Cast shadows', true, 'bool']]],
  ['Movement', [
    ['poseLag', 'Head lag', .13, 0, 1, .01], ['faceLag', 'Expression lag', .07, 0, .8, .01],
    ['poseGain', 'Head amount', 1, .3, 1.8, .01], ['faceGain', 'Expression amount', .85, 0, 1.8, .01],
    ['sway', 'Follow position', .35, 0, 1, .01], ['turnAngle', 'Turn needed °', 14, 5, 35, 1],
    ['nodAngle', 'Nod needed °', 9, 4, 25, 1], ['minFace', 'Face size to begin', .16, .05, .5, .01]]],
  ['Sea of faces', [
    ['seaCount', 'Faces', 46, 0, 80, 1], ['seaBright', 'Brightness', .5, 0, 1, .01],
    ['seaVisit', 'During a visit', .03, 0, .4, .01], ['seaDrift', 'Drift', .5, 0, 3, .01],
    ['seaLife', 'Life of a face (s)', 34, 6, 120, 1], ['seaDepth', 'Depth', 3.2, .5, 7, .1],
    ['seaScale', 'Size', 1, .3, 2.5, .05], ['blanks', 'Blank labels left on this screen', 0, 0, 500, 1]]],
  ['Picture', [
    ['bg', 'Background', '#050505', 'color'], ['grain', 'Grain', .07, 0, .4, .01],
    ['vignette', 'Vignette', .55, 0, 1, .01], ['mirrorColour', 'Mirror colour', 1, 0, 1, .01],
    ['mirrorBright', 'Mirror brightness', 1, .2, 1.2, .01]]],
  ['Text', [
    ['layout', 'Layout', 'side', ['side', 'below']], ['ink', 'Colour', '#e9e6e0', 'color'],
    ['font', 'Typeface (reading page)', 'Helvetica Neue', ['Helvetica Neue', 'Avenir Next', 'Futura', 'Gill Sans', 'Arial', 'system-ui']],
    ['weight', 'Weight (reading page)', 300, 100, 700, 100], ['textSize', 'Size', 1, .5, 2.2, .05],
    ['track', 'Letter spacing', 0, -.03, .12, .005], ['showSource', 'Show source', true, 'bool'], ['plateSize', 'Photograph size', 1, .5, 1.6, .05],
    ['idle', 'While no one is here', 'Step closer.\nMeet someone the book turned into a type.', 'text'],
    ['intro', 'Introduction', 'You chose to stand in front of this camera.\nWe do not know if the people in this book had that choice.\nThis is one of them. The book printed this face as a type, not a person.', 'text'],
    ['prompts', 'The photographer’s orders: left, right, up, down', 'Turn to your left.\nNow your right.\nChin up.\nLower.', 'text'],
    ['hold', 'Before the shutter, and if they move', 'Hold still.\nStiller.', 'text'],
    ['held', 'After the shutter: if they obeyed, if not, then the book', 'You did as you were told.\nYou did not do as you were told. We do not know if they could refuse.\nThe book says of some of the people it photographed: / “it was found necessary to detain them for some days, and their alarm at this was excessive.”', 'text'],
    ['choose', 'Choosing a label', 'The book printed one of these labels under this face. / Which one? Turn your head to choose.', 'text'],
    ['machine', 'A model guesses age, gender and mood at the end', true, 'bool'],
    ['judge', 'While the machine’s label is up', 'In 1868 it took officers with cameras to do this. / Today a machine does it in a moment.\nCameras now capture faces in the street. / Software sorts them. Police in India use it too.\nThis one did not ask you, and it can be wrong.\nIt prints its guess as a fact, as the book did.\nShake your head to refuse it.', 'text'],
    ['judged', 'If they refused, if not, then after', 'You refused it.\nWe refuse it with you.\nYour label is blank.', 'text'],
    ['race', 'FairFace guesses race too (works on this computer only, never on the public page)', true, 'bool'],
    ['raceCredit', 'Source of the race guess', 'Race guessed by FairFace, by Kimmo Kärkkäinen and Jungseock Joo. It learned from photos on Flickr and has only seven boxes to choose from.', 'text'],
    ['credit', 'Source of the machine’s guess', 'Guessed by face-api.js, by Vincent Mühler and Vladimir Mandic.\nIt learned age and gender from photo collections including Wikipedia and IMDB, and mood partly from “images scraped from the web”.', 'text'],
    ['chose', 'After: if they chose, shook their head, or did nothing', 'You looked for a type.\nYou refused to choose. The book did not.\nYou did not choose. The book did.', 'text'],
    ['plan', 'Then, about the book', 'The editors admitted the pictures were taken “without any definite plan”. / The government published them anyway.', 'text'],
    ['refuse', 'Before the label breaks', 'Three years after this book, a new law let the government declare whole communities criminal by birth.\nLabels can do that. Shake your head to refuse this one.', 'text'],
    ['broke', 'If the visitor broke the label', 'You took this face back from its label.', 'text'],
    ['crowd', 'In the crowd', 'They have been looked at since 1868.\nNow they look at you.', 'text'],
    ['count', 'Blank labels: the first, then more. {n} is filled in', 'One blank label hangs here now. It is yours.\n{n} blank labels hang here now. One is yours.', 'text'],
    ['context', 'History, while the face is theirs to move', 'It moves with you.\nIn 1861 the British government asked its provinces in India for photographs of the people there.\nFour years earlier, much of India had risen against it. Historians say it wanted to know who might resist.\nNow you are the one in front of the camera.', 'text'],
    ['noname', 'If the book gives no name', 'The book gives a label. It does not give a name.', 'text'], ['named', 'If it does. {name} is filled in', 'The book does give a name: {name}.', 'text'],
    ['turn', 'Ending', 'We take this face back from its label.\nIt was never the Empire’s to classify.\nWe did not ask permission either. This sculpture is our guess, not the person.', 'text'],
    ['aim', 'Why this piece exists', 'Why make this? The book taught people to look at a face and see a type.\nWe wanted you to spend time with one face instead.\nWe cannot undo the book. We can refuse its labels.', 'text'],
    ['back', 'As the face goes back', 'Now the face goes back to you.', 'text'],
    ['ask', 'Closing questions', 'If someone photographed you for a book like this, what label would they print?\nWho would decide? Would anyone ask you?', 'text'],
    ['guesses', 'Labels tried on the visitor, each struck out', 'Your skin?\nYour faith?\nYour work?\nYour passport?', 'text'],
    ['more', 'Invitation to read', 'There is more to know about this book.\nChoose “About the book”, top right.', 'text']]],
];
export const DEFAULTS = Object.fromEntries(SCHEMA.flatMap(([, r]) => r.map(([k, , d]) => [k, d])));
export const PRESETS = {
  Terracotta: {},
  Basalt: { tone: '#5d5a58', shade: '#050506', key: 1.35, gloss: .42, rim: .5, glow: 0 },
  Bronze: { tone: '#7c5230', shade: '#070403', key: 1.2, gloss: .75, rim: .55, glow: .2, detail: .6 },
  Dust: { material: 'dust', key: 1.5, fill: .24, dustSize: 1.7 },
};
const KEY = 'people-of-india.config';
// Words that were defaults before. A saved copy of these is replaced by the new words.
const OLD = { judge: 'In 1868 it took officers with cameras to do this. / Today a machine does it in a moment.\nCameras now capture faces in the street. / Software sorts them. Police in India use it too.\nThis one did not ask you, and it can be wrong. / It prints its guess as a fact, as the book did.\nShake your head to refuse it.', ask: 'If someone photographed you for a book like this, what label would they print?\nWho would decide? Would anyone ask you?\nOur software measured your face to make this work. We leave your label blank.', gate: 'This work uses your camera.\nYour face will move a sculpture of someone photographed for a British book in 1868.\nYour picture stays on this device. Nothing is recorded or sent.', prompts: 'Turn your head to the left.\nTo the right.\nLook up.\nLook down.\nIt moves with you.', context: 'In 1861 the British government asked its provinces in India for photographs of the people there.\nFour years earlier, much of India had risen against it. Historians say it wanted to know who might resist.\nThe editors admitted the pictures were taken “without any definite plan”. The government published them anyway.\nThree years after this book, a new law let it declare whole communities criminal by birth.', turnHold: 12, openSecs: 20, opening: 'London, 1868. / The British government publishes The People of India.\nAfter the uprising of 1857, it photographed people across India. / The book sorted them into tribes and types.\nIt prints the names of its photographers. / Of these 36 people, it names two.\nNow a camera is being used on them again, by us. / That technology allows it does not make it right.\nNone of them could agree to this. / We do it to look again, with them at the centre.', idle: 'The People of India, 1868.\nStep closer.', intro: 'In 1868, the British Empire published The People of India.\nIt photographed people in order to sort and label them.\nThis is one of the people it labelled.', turn: 'We take this face back from its label.\nIt was never the Empire’s to classify.' };
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
for (const k in OLD) if (saved[k] === OLD[k]) delete saved[k];
export const cfg = { ...DEFAULTS };
const subs = [];
export const onChange = f => { subs.push(f); f(); };
export function setCfg(patch) {
  for (const [k, v] of Object.entries(patch)) if (k in DEFAULTS && typeof v === typeof DEFAULTS[k]) cfg[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {}
  subs.forEach(f => f());
}
setCfg(saved);
