const loginForm = document.querySelector("#login-form");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const passwordToggle = document.querySelector("#password-toggle");
const emailError = document.querySelector("#email-error");
const passwordError = document.querySelector("#password-error");
const formStatus = document.querySelector("#form-status");

passwordToggle.addEventListener("click", () => {
  const isPasswordVisible = passwordInput.type === "text";
  passwordInput.type = isPasswordVisible ? "password" : "text";
  passwordToggle.setAttribute("aria-pressed", String(!isPasswordVisible));
  passwordToggle.setAttribute("aria-label", isPasswordVisible ? "Show password" : "Hide password");
});

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  emailError.textContent = "";
  passwordError.textContent = "";
  emailInput.classList.remove("has-error");
  passwordInput.classList.remove("has-error");
  formStatus.textContent = "";

  let isValid = true;
  if (!emailInput.value.trim()) {
    emailError.textContent = "Please enter your email address.";
    emailInput.classList.add("has-error");
    isValid = false;
  }
  if (!passwordInput.value) {
    passwordError.textContent = "Please enter your password.";
    passwordInput.classList.add("has-error");
    isValid = false;
  }
  if (isValid) formStatus.textContent = "Login prototype — backend integration coming soon.";
});