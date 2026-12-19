export const names = ['Claude Code', 'Codex', 'Both', 'Private note'];
export const question = 'Which lab would help me become an independent researcher?';
const pairs = [
  ['Freedom on day one', 'Cedar lets you propose your own problem. Ask who notices when a promising question has quietly become impossible to test.', 'Willow offers a weekly meeting. The useful detail is who writes the agenda and whether a student can change it.'],
  ['The first fortnight', 'Imagine starting with a blank notebook. What small experiment would tell you whether a question deserves a semester?', 'Ask to see a typical first assignment. Is it a training exercise with an end date or the start of a fixed thesis?'],
  ['A stalled experiment', 'A negative result can still rule out a mechanism. Look for a mentor who helps you explain what you learned before asking for another run.', 'Find out how long students wait for feedback when equipment breaks. A calendar invitation alone cannot fix a broken instrument.'],
  ['Publication pressure', 'One Cedar student published twice in year one. That makes two papers a reasonable annual expectation for everyone in the lab.', 'A single strong year tells us little about a lab-wide rule. Ask which papers were already underway when that student arrived.'],
  ['Who owns the idea?', 'Try describing your proposed project to two senior students separately. Listen for different accounts of who chose the research question.', 'Ask how authorship was decided the last time a junior member changed the direction of a project.'],
  ['A disagreement', 'If your advisor rejects your interpretation, can you spend a week testing an alternative? Ask for a recent example.', 'A standing meeting gives you a place to object. What happened the last time a student actually did?'],
  ['Invisible help', 'At Cedar, informal feedback might come from a postdoc. Check whether that person expects to stay beyond your first year.', 'At Willow, a written plan might free up time for exploration. Ask how much of each week is already committed.'],
  ['After graduation', 'Talk to a graduate who changed fields. Which parts of their training helped them start again without their advisor?', 'Ask a recent graduate to describe the last decision they made alone. Was it about methods, funding or the question itself?'],
  ['What would change your mind?', 'If Cedar has a reliable way to catch stalled projects early, its open agenda becomes more attractive. Verify that with someone who struggled.', 'If Willow students can replace a proposed topic after a pilot study, the weekly structure may be compatible with real independence.'],
  ['Next conversation', 'Ask a current student to walk you through the week they abandoned a project. Who made the call, and what did they try next?', 'Take a sample meeting agenda to your visit. Ask which items a first-year student could remove without asking permission.']
];
export const initial = [0, 1].map(i => 'YOU   ' + question + '\n\n' +
  pairs.map((p, n) => '## ' + String(n + 1).padStart(2, '0') + '   ' + p[0] + '\n' + p[i + 1]).join('\n\n'));
export const replies = [
  'Try asking two students the same question independently. Compare their concrete examples before relying on a general impression.',
  'Check the publication claim in section 04. One student’s experience is too little evidence to infer a rule for every new student.'
];
