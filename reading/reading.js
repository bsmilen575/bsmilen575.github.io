const topics = [...document.querySelectorAll('.files details')];
const toggle = document.querySelector('.reading-heading button');

function updateLabel() {
  toggle.textContent = topics.every(topic => topic.open) ? 'collapse all' : 'expand all';
}

function revealTopic() {
  const target = document.getElementById(location.hash.slice(1));
  if (target && target.matches('.files details')) {
    target.open = true;
    target.scrollIntoView({block: 'start'});
  }
}

toggle.hidden = false;
toggle.addEventListener('click', () => {
  const expand = !topics.every(topic => topic.open);
  for (const topic of topics) topic.open = expand;
  updateLabel();
});
for (const topic of topics) topic.addEventListener('toggle', updateLabel);
window.addEventListener('hashchange', revealTopic);
revealTopic();
updateLabel();
