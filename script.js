const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');
menuToggle.addEventListener('click', () => {
  const isOpen = nav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}));

const modal = document.getElementById('account-modal');
const modalTitle = document.getElementById('modal-title');
const form = document.getElementById('signup-form');
const formMessage = document.getElementById('form-message');
const planSelect = document.getElementById('plan');

function openModal(mode = 'register', plan = '') {
  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  formMessage.textContent = '';
  if (mode === 'login') {
    modalTitle.textContent = 'Welcome back.';
    formMessage.textContent = 'Login will be connected when the secure member system is added.';
  } else {
    modalTitle.textContent = 'Join the community.';
  }
  if (plan) planSelect.value = plan;
  document.getElementById('full-name').focus();
}
function closeModal() {
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
}
document.querySelectorAll('[data-open]').forEach(button => {
  button.addEventListener('click', () => openModal(button.dataset.open, button.dataset.plan || ''));
});
document.querySelector('.modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
document.querySelector('[data-switch="login"]').addEventListener('click', () => openModal('login'));

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = document.getElementById('full-name').value.trim();
  const email = document.getElementById('email').value.trim();
  const plan = planSelect.value;
  if (!name || !email) return;
  formMessage.textContent = `Thanks, ${name}. Your ${plan} interest has been captured in this demo only. No account or payment has been created.`;
});
document.getElementById('year').textContent = new Date().getFullYear();
