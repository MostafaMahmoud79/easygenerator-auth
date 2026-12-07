import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider';
import { ApplicationPage } from './pages/ApplicationPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SignInPage } from './pages/SignInPage';
import { SignUpPage } from './pages/SignUpPage';
import { RedirectIfAuthenticated } from './routes/RedirectIfAuthenticated';
import { RequireAuth } from './routes/RequireAuth';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/app" replace />} />
          <Route
            path="/sign-up"
            element={
              <RedirectIfAuthenticated>
                <SignUpPage />
              </RedirectIfAuthenticated>
            }
          />
          <Route
            path="/sign-in"
            element={
              <RedirectIfAuthenticated>
                <SignInPage />
              </RedirectIfAuthenticated>
            }
          />
          <Route
            path="/app"
            element={
              <RequireAuth>
                <ApplicationPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
