import AuthScreen from './auth-screen';

/** `/sign-in` entry point: the shared auth screen in its Log In state (#211). */
export default function SignInScreen() {
  return <AuthScreen initialMode="login" />;
}
