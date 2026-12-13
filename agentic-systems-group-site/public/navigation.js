const menu = document.querySelector('.menu');
menu.hidden = false;
function expand(open) {
  menu.setAttribute('aria-expanded',String(open));
  document.querySelector('.mast').classList.toggle('open',open);
}
menu.onclick = () => expand(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    expand(false);
    menu.focus();
  }
});
document.querySelector('.mast').addEventListener('focusout', event => {
  if (!event.currentTarget.contains(event.relatedTarget)) expand(false);
});
