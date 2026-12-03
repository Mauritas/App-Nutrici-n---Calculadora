'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSignIn } from '@clerk/nextjs';
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  Loader2,
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';

export default function LoginForm() {
  const router = useRouter();
  const { signIn, fetchStatus } = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'credentials' | 'verify_code'>('credentials');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const finalizeSession = async () => {
    if (!signIn) return;
    const { error: finalizeError } = await signIn.finalize({
      navigate: ({ decorateUrl }) => {
        const destination = decorateUrl('/dashboard');
        if (destination.startsWith('http')) {
          window.location.href = destination;
        } else {
          router.push(destination);
          router.refresh();
        }
      },
    });

    if (finalizeError) {
      console.error('Clerk finalize error:', finalizeError);
      setError(finalizeError.longMessage || finalizeError.message);
      setLoading(false);
    }
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;

    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const { error: signInError } = await signIn.password({
        emailAddress: email,
        password,
      });

      if (signInError) {
        console.error('Clerk sign-in error:', signInError);
        const errCode = signInError.code;

        if (errCode === 'session_exists') {
          router.push('/dashboard');
          router.refresh();
          return;
        }

        if (errCode === 'form_password_incorrect' || errCode === 'form_identifier_not_found') {
          setError('Credenciales inválidas. Por favor verifica tu correo y contraseña asignados.');
        } else {
          setError(
            `${signInError.longMessage || signInError.message}${errCode ? ` (${errCode})` : ''}`
          );
        }
        setLoading(false);
        return;
      }

      if (signIn.status === 'complete') {
        await finalizeSession();
        return;
      }

      if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
        const { error: sendError } = await signIn.mfa.sendEmailCode();
        if (sendError) {
          console.error('Clerk sendEmailCode error:', sendError);
          setError(
            `${sendError.longMessage || sendError.message}${sendError.code ? ` (${sendError.code})` : ''}`
          );
          setLoading(false);
          return;
        }

        setStep('verify_code');
        setInfo(`Enviamos un código de 6 dígitos a ${email} para confirmar este dispositivo.`);
        setLoading(false);
        return;
      }

      setError(`Se requiere un paso adicional para completar el acceso (estado: ${signIn.status}).`);
      setLoading(false);
    } catch (err) {
      console.error('Unexpected sign-in error:', err);
      setError('No se pudo conectar con el servicio de autenticación. Intenta nuevamente.');
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;

    setLoading(true);
    setError(null);

    try {
      const { error: verifyError } = await signIn.mfa.verifyEmailCode({
        code: code.trim(),
      });

      if (verifyError) {
        console.error('Clerk verifyEmailCode error:', verifyError);
        if (verifyError.code === 'form_code_incorrect') {
          setError('El código ingresado es incorrecto. Revisa tu correo e intenta nuevamente.');
        } else {
          setError(
            `${verifyError.longMessage || verifyError.message}${verifyError.code ? ` (${verifyError.code})` : ''}`
          );
        }
        setLoading(false);
        return;
      }

      if (signIn.status === 'complete') {
        await finalizeSession();
        return;
      }

      setError(`No se pudo completar la verificación (estado: ${signIn.status}).`);
      setLoading(false);
    } catch (err) {
      console.error('Unexpected verify error:', err);
      setError('Error al verificar el código. Intenta nuevamente.');
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!signIn || resending) return;
    setResending(true);
    setError(null);
    try {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) {
        setError(sendError.longMessage || sendError.message);
      } else {
        setInfo(`Reenviamos un nuevo código a ${email}.`);
      }
    } finally {
      setResending(false);
    }
  };

  const handleBackToCredentials = async () => {
    setError(null);
    setInfo(null);
    setCode('');
    setStep('credentials');
    if (signIn) {
      await signIn.reset();
    }
  };

  const isBusy = loading || fetchStatus === 'fetching';

  return (
    <div className="w-full max-w-md card-uiverse-dark p-6 sm:p-7">
      {/* Logos e Identidad (recortado ajustado sin espacio blanco sobrante) */}
      <div className="text-center mb-4">
        <div className="h-16 w-44 mx-auto overflow-hidden flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/Logo_Blanco_Vertical.png"
            alt="Lic. Mauro Gómez - Nutricionista"
            className="w-full h-full object-contain scale-125"
          />
        </div>
        <h2 className="font-heading text-lg font-bold tracking-tight text-white mt-2">
          {step === 'credentials' ? 'Acceso Pacientes' : 'Verificación de Dispositivo'}
        </h2>
        <p className="text-xs text-brand-cream/70 mt-0.5">
          {step === 'credentials'
            ? 'Ingresa con las credenciales de tu consulta nutricional'
            : 'Confirma el código enviado a tu correo electrónico'}
        </p>
      </div>

      {/* Alerta de Error */}
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-brand-red/20 border border-brand-red/50 text-brand-cream text-xs flex items-start space-x-2.5">
          <AlertCircle className="w-4 h-4 text-brand-red flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Aviso Informativo */}
      {info && !error && (
        <div className="mb-4 p-3 rounded-xl bg-brand-gold/15 border border-brand-gold/40 text-brand-cream text-xs flex items-start space-x-2.5">
          <ShieldCheck className="w-4 h-4 text-brand-gold flex-shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}

      {step === 'credentials' ? (
        <form onSubmit={handleSubmitCredentials} className="space-y-3.5">
          <div>
            <label className="block text-[11px] font-heading font-semibold text-brand-cream/80 uppercase tracking-wider mb-1.5">
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-gold/80" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="paciente@ejemplo.com"
                className="w-full pl-10 pr-4 py-2.5 bg-white/10 border-2 border-white/20 rounded-xl text-white placeholder-brand-cream/40 text-base sm:text-sm focus:outline-none focus:border-brand-gold focus:bg-white/15 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-heading font-semibold text-brand-cream/80 uppercase tracking-wider mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-gold/80" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 bg-white/10 border-2 border-white/20 rounded-xl text-white placeholder-brand-cream/40 text-base sm:text-sm focus:outline-none focus:border-brand-gold focus:bg-white/15 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="btn-uiverse btn-uiverse-primary w-full py-3 px-4 text-sm space-x-2 mt-1"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Iniciando sesión...</span>
              </>
            ) : (
              <>
                <span>Ingresar a Mi Portal</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-brand-cream/80 uppercase tracking-wider mb-2">
              Código de Verificación (6 dígitos)
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full px-4 py-3.5 bg-white/10 border border-white/20 rounded-xl text-white placeholder-brand-cream/40 text-center text-xl font-bold tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-brand-gold focus:border-transparent transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={isBusy || code.length < 6}
            className="w-full py-3.5 px-4 bg-brand-red hover:bg-brand-red/90 text-white font-bold rounded-xl text-sm shadow-lg flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verificando...</span>
              </>
            ) : (
              <>
                <span>Verificar e Ingresar</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={handleBackToCredentials}
              className="flex items-center space-x-1.5 text-brand-cream/70 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Cambiar correo</span>
            </button>

            <button
              type="button"
              onClick={handleResendCode}
              disabled={resending}
              className="flex items-center space-x-1.5 text-brand-gold hover:text-brand-gold/80 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              <span>{resending ? 'Reenviando...' : 'Reenviar código'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 pt-4 border-t border-white/10 text-center text-[11px] text-brand-cream/55">
        ¿Olvidaste tu contraseña o necesitas acceso?
        <br />
        Contacta a tu nutricionista en la próxima consulta.
      </div>
    </div>
  );
}
