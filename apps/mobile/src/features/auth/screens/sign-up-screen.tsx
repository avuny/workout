import AuthScreen from './auth-screen';

/** `/sign-up` entry point: the shared auth screen in its Sign Up state (#211). */
export default function SignUpScreen() {
  return <AuthScreen initialMode="signup" />;
}
