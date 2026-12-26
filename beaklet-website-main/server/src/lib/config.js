// Refuse to start with settings that are missing or unsafe, instead of failing later in front of a
// customer. Messages never include the values themselves.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

function publicUrlProblem(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return 'PUBLIC_URL must be a full address, for example https://beaklet.com.';
  }
  if (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL.includes(url.hostname))) return null;
  return 'PUBLIC_URL must start with https:// (sign-in cookies only travel over HTTPS).';
}

export function checkConfig(env) {
  const errors = [];
  const warnings = [];
  const production = env.NODE_ENV === 'production';
  const set = (key) => Boolean(String(env[key] || '').trim());
  const keys = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'].filter(set);

  if (!production && /^rzp_live_/.test(env.RAZORPAY_KEY_ID || '')) errors.push('RAZORPAY_KEY_ID is a LIVE key. Use test keys outside production.');
  if (keys.length === 1) errors.push('Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither.');
  if (set('MFA_SECRET_KEY') && env.MFA_SECRET_KEY.length < 32) errors.push('MFA_SECRET_KEY must be at least 32 characters.');
  if (env.ADMIN_MFA_REQUIRED === 'true' && !set('MFA_SECRET_KEY')) errors.push('ADMIN_MFA_REQUIRED needs MFA_SECRET_KEY.');
  if (set('TRUST_PROXY') && !/^\d+$/.test(env.TRUST_PROXY.trim())) errors.push('TRUST_PROXY must be a whole number: the number of proxies.');
  if (!production) return { errors, warnings };

  if (!set('MONGODB_URI')) errors.push('MONGODB_URI is required.');
  else if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) errors.push('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
  if (!set('PUBLIC_URL')) errors.push('PUBLIC_URL is required: it is used in emails, the sitemap and search tags.');
  else if (publicUrlProblem(env.PUBLIC_URL)) errors.push(publicUrlProblem(env.PUBLIC_URL));
  if (set('RAZORPAY_API_URL')) errors.push('RAZORPAY_API_URL must be empty in production: it redirects payment calls.');
  if (keys.length === 2 && !set('RAZORPAY_WEBHOOK_SECRET')) {
    errors.push('RAZORPAY_WEBHOOK_SECRET is required with Razorpay keys: without it, paid orders can be missed.');
  }

  if (!set('TRUST_PROXY')) warnings.push('TRUST_PROXY is not set: behind a proxy all visitors share one rate limit.');
  if (!keys.length) warnings.push('Razorpay is not configured: only cash on delivery is offered.');
  else if (/^rzp_test_/.test(env.RAZORPAY_KEY_ID)) warnings.push('Razorpay TEST keys are in use: no real money moves.');
  if (!set('SMTP_URL')) warnings.push('SMTP_URL is not set: no email is sent.');
  if (!set('UPLOAD_DIR')) warnings.push('UPLOAD_DIR is not set: uploaded photos are lost when the app is replaced.');
  if (!set('MFA_SECRET_KEY')) warnings.push('MFA_SECRET_KEY is not set: admins cannot turn on two-step sign-in.');
  if (set('ADMIN_PASSWORD')) warnings.push('ADMIN_PASSWORD is set: remove it once the admin account exists.');
  return { errors, warnings };
}
