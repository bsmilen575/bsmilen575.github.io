const get = (id) => document.getElementById(id);
const dialog = get('conversation'),
  log = get('messages'),
  replies = get('replies'),
  form = get('say'),
  input = get('words');
const live = document.querySelector('meta[name="dialogue"]')?.content === 'live';
const memory = new Map();
let current, request;
function line(text, kind = '') {
  const p = document.createElement('p');
  p.className = kind;
  p.textContent = text;
  log.appendChild(p);
  log.scrollTop = log.scrollHeight;
  return p;
}
function waiting(flag) {
  for (const button of dialog.querySelectorAll('#say button, #replies button')) button.disabled = flag;
}
async function respond(text, written) {
  if (request || !text.trim()) return;
  const actor = current;
  const history = memory.get(actor.id);
  line(text, 'mine');
  input.value = '';
  let answer = written;
  if (live) {
    const typing = line(actor.person.name + ' is thinking…', 'pending');
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 22000);
    waiting(true);
    try {
      const response = await fetch('/api/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ character: actor.id, history: history.slice(-12), message: text }),
        signal: controller.signal,
      });
      if (!response.ok) throw Error('Dialogue is unavailable');
      const data = await response.json();
      if (!data.answer) throw Error('Missing reply');
      answer = data.answer;
    } catch {
      if (request === controller) {
        line('Live dialogue is unavailable. Try sending your message again.', 'pending');
        input.value = text;
      }
      return;
    } finally {
      clearTimeout(timeout);
      typing.remove();
      if (request === controller) {
        request = null;
        waiting(false);
      }
    }
  }
  if (!dialog.open || current !== actor) return;
  history.push({ role: 'user', content: text }, { role: 'assistant', content: answer });
  if (history.length > 24) history.splice(0, 2);
  line(answer);
}
export function talk(actor) {
  current = actor;
  const { id, person, map } = actor;
  if (!memory.has(id)) memory.set(id, []);
  get('speaker').textContent = person.name;
  get('mode').textContent = live ? 'Live conversation' : 'Choose a question';
  const portrait = get('portrait').querySelector('img');
  portrait.src = map.image.src;
  portrait.dataset.id = id;
  log.replaceChildren();
  line(person.hello);
  for (const item of memory.get(id)) line(item.content, item.role === 'user' ? 'mine' : '');
  replies.replaceChildren();
  for (const [question, reply] of person.lines) {
    const b = document.createElement('button');
    b.textContent = question;
    b.onclick = () => respond(question, reply);
    replies.appendChild(b);
  }
  form.hidden = !live;
  input.value = '';
  dialog.showModal();
  log.scrollTop = log.scrollHeight;
  if (live && matchMedia('(pointer:fine)').matches) input.focus();
}
form.onsubmit = (e) => {
  e.preventDefault();
  respond(input.value.trim());
};
get('dismiss').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  request?.abort();
  request = null;
  current = null;
  waiting(false);
  get('view').focus({ preventScroll: true });
});
dialog.onclick = (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    dialog.close();
};
