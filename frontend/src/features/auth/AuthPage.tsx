import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { KeyRound, Lock, ShieldCheck, Sparkles, User } from 'lucide-react'
import { Button, Input } from '../../components/ui'
import { useAuth } from './AuthContext'
import { changePassword as apiChangePassword } from '../../api/auth'
import { ApiError } from '../../api/client'
import type { Me } from '../../api/types'

type Step = 'login' | 'change-password'

const STATS = [
  { label: "Yo'nalish", value: '13' },
  { label: 'Hudud', value: '14' },
  { label: 'Texnikum', value: '400+' },
]

export default function AuthPage() {
  const navigate = useNavigate()
  const { login, refetchMe, user, loading } = useAuth()

  useEffect(() => {
    if (loading || !user) return
    if (user.must_change_password) {
      setStep('change-password')
    } else {
      navigate(user.role === 'STUDENT' ? '/cabinet' : '/staff', { replace: true })
    }
  }, [loading, user, navigate])

  const [step, setStep] = useState<Step>('login')
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPassword2, setNewPassword2] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!loginId.trim()) nextErrors.loginId = 'Login yoki telefon raqamini kiriting'
    if (!password.trim()) nextErrors.password = 'Parolni kiriting'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const { mustChangePassword, me } = await login(loginId.trim(), password)
      if (mustChangePassword) {
        setStep('change-password')
      } else {
        navigateHome(me)
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setFormError("Urinishlar soni oshib ketdi. 15 daqiqadan so'ng qayta urining.")
      } else {
        setFormError('Login yoki parol notoʻgʻri.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function navigateHome(me: Me) {
    navigate(me.role === 'STUDENT' ? '/cabinet' : '/staff', { replace: true })
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!oldPassword) nextErrors.oldPassword = 'Joriy parolni kiriting'
    if (!newPassword) nextErrors.newPassword = 'Yangi parolni kiriting'
    if (newPassword && newPassword.length < 8) nextErrors.newPassword = "Kamida 8 ta belgidan iborat bo'lishi kerak"
    if (newPassword !== newPassword2) nextErrors.newPassword2 = 'Parollar mos kelmadi'
    setErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await apiChangePassword(oldPassword, newPassword)
      const me = await refetchMe()
      navigateHome(me)
    } catch {
      setFormError("Parolni o'zgartirib bo'lmadi. Ma'lumotlarni tekshiring.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-white">
      <div className="relative hidden w-1/2 overflow-hidden bg-navy md:flex md:flex-col md:justify-between md:p-12">
        <BackgroundBlobs />
        <div className="relative z-10 flex items-center gap-2 text-white">
          <Sparkles className="h-6 w-6 text-blue" />
          <span className="text-lg font-bold">Iqtidorli Yoshlar</span>
        </div>

        <div className="relative z-10">
          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-md text-3xl font-bold leading-snug text-white"
          >
            Har bir yutuq davlat reestrida — ishonchli va shaffof.
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-4 max-w-md text-sm text-white/70"
          >
            Kasbiy ta'lim agentligi tizimiga xush kelibsiz. Talaba, operator va admin — barchasi bitta
            platformada.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="relative z-10 flex gap-8"
        >
          {STATS.map((stat) => (
            <div key={stat.label}>
              <div className="text-2xl font-bold text-white">{stat.value}</div>
              <div className="text-xs text-white/60">{stat.label}</div>
            </div>
          ))}
        </motion.div>
      </div>

      <div className="flex w-full flex-col items-center justify-center px-6 py-12 md:w-1/2">
        <div className="mb-8 flex items-center gap-2 text-navy md:hidden">
          <Sparkles className="h-6 w-6 text-blue" />
          <span className="text-lg font-bold">Iqtidorli Yoshlar</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          <AnimatePresence mode="wait">
            {step === 'login' ? (
              <motion.div
                key="login"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
              >
                <h1 className="text-2xl font-bold text-navy">Tizimga kirish</h1>
                <p className="mt-1 text-sm text-slate-500">Login va parolingizni kiriting</p>

                <form className="mt-8 flex flex-col gap-4" onSubmit={handleLogin} noValidate>
                  <Input
                    id="loginId"
                    label="Login"
                    icon={<User className="h-4 w-4" />}
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    error={errors.loginId}
                    autoFocus
                  />
                  <Input
                    id="password"
                    label="Parol"
                    type="password"
                    icon={<Lock className="h-4 w-4" />}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={errors.password}
                  />
                  <ErrorBanner message={formError} />
                  <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                    {submitting ? 'Tekshirilmoqda...' : 'Kirish'}
                  </Button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="change-password"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25 }}
              >
                <div className="mb-1 flex items-center gap-2 text-navy">
                  <ShieldCheck className="h-5 w-5" />
                  <h1 className="text-2xl font-bold">Parolni almashtirish</h1>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Birinchi marta tizimga kirdingiz. Davom etish uchun doimiy parol o'rnating.
                </p>

                <form className="mt-8 flex flex-col gap-4" onSubmit={handleChangePassword} noValidate>
                  <Input
                    id="oldPassword"
                    label="Joriy (vaqtinchalik) parol"
                    type="password"
                    icon={<KeyRound className="h-4 w-4" />}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    error={errors.oldPassword}
                    autoFocus
                  />
                  <Input
                    id="newPassword"
                    label="Yangi parol"
                    type="password"
                    icon={<Lock className="h-4 w-4" />}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    error={errors.newPassword}
                  />
                  <Input
                    id="newPassword2"
                    label="Yangi parolni tasdiqlang"
                    type="password"
                    icon={<Lock className="h-4 w-4" />}
                    value={newPassword2}
                    onChange={(e) => setNewPassword2(e.target.value)}
                    error={errors.newPassword2}
                  />
                  <ErrorBanner message={formError} />
                  <Button type="submit" className="mt-2 w-full" disabled={submitting}>
                    {submitting ? 'Saqlanmoqda...' : 'Saqlash va davom etish'}
                  </Button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  )
}

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null
  return (
    <motion.div
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
      transition={{ duration: 0.4 }}
      className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      {message}
    </motion.div>
  )
}

function BackgroundBlobs() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-blue/30 blur-3xl"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -bottom-32 -right-16 h-112 w-md rounded-full bg-blue/20 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, -20, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-size-[24px_24px]" />
    </div>
  )
}
