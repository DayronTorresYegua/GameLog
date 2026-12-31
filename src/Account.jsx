import { useEffect, useState } from 'react'
import { Cloud, LoaderCircle, LogIn, LogOut } from 'lucide-react'
import { cloud, redirectTo } from './cloud.js'
import { Dialog } from './ui.jsx'
import './account.css'

export function Session({ children }) {
  const [user, setUser] = useState(cloud ? undefined : null)
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    if (!cloud) return
    const { data } = cloud.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (!session) setRecovery(false)
      setUser(session?.user || null)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (user === undefined) return <div className="loading" role="status">Comprobando sesión…</div>
  if (recovery) return <AccountDialog initial="update" close={() => setRecovery(false)}/>
  return children(user)
}

export function AccountButton({ user, login }) {
  const [error, setError] = useState(false)
  if (!cloud) return null
  if (!user) return <button onClick={login}><LogIn/>Iniciar sesión</button>
  async function logout() {
    try {
      const { error } = await cloud.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch { setError(true) }
  }
  return <button onClick={logout}><LogOut/>{error ? 'Reintentar cierre de sesión' : 'Cerrar sesión'}</button>
}

const titles = {
  login: 'Iniciar sesión', register: 'Crear cuenta', reset: 'Enviar enlace', update: 'Cambiar contraseña',
}
const errors = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Confirma tu correo antes de iniciar sesión.',
  email_address_invalid: 'Revisa la dirección de correo o utiliza otra.',
  email_address_not_authorized: 'El servicio de correo de GameLog aún está en pruebas y no puede enviar enlaces a esta dirección.',
  weak_password: 'Prueba con una contraseña más larga y variada.',
  user_already_exists: 'Ya existe una cuenta con ese correo.',
  over_email_send_rate_limit: 'Espera un momento antes de solicitar otro correo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
}

export function AccountDialog({ close, initial = 'login' }) {
  const [mode, setMode] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')
  const login = mode === 'login'
  const register = mode === 'register'
  function change(next) {
    setMode(next)
    setError('')
    setSent('')
  }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const fields = new FormData(event.currentTarget)
      const email = fields.get('email')?.trim()
      const password = fields.get('password')
      const auth = cloud.auth
      let response
      if (login) response = await auth.signInWithPassword({ email, password })
      if (register) response = await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
      if (mode === 'reset') response = await auth.resetPasswordForEmail(email, { redirectTo })
      if (mode === 'update') response = await auth.updateUser({ password })
      if (response.error) throw response.error
      if (mode === 'reset' || (register && !response.data.session)) {
        setSent('Revisa tu correo y abre el enlace en este navegador para continuar.')
      } else close()
    } catch (reason) {
      const emailFailure = (register || mode === 'reset') && reason.status >= 500
      setError(errors[reason.code] || (emailFailure
        ? 'No se pudo enviar el enlace. Vuelve a intentarlo más tarde.'
        : 'No se pudo completar la solicitud. Comprueba los datos y la conexión.'))
    } finally { setBusy(false) }
  }
  return <Dialog title={titles[mode]} className="account edit-dialog" close={close}>
    {sent ? <p role="status">{sent}</p> : <form onSubmit={submit}>
      {(login || register) && <p>Guarda tu biblioteca y tu perfil en la nube para acceder desde otros dispositivos.</p>}
      {mode !== 'update' && <label>Correo electrónico
        <input type="email" name="email" autoComplete="email" data-initial-focus required/>
      </label>}
      {mode !== 'reset' && <label>Contraseña
        <input type="password" name="password" required minLength={login ? 1 : 8}
          placeholder={login ? '' : 'Mínimo 8 caracteres'} autoComplete={login ? 'current-password' : 'new-password'}/>
      </label>}
      {error && <span className="form-error" role="alert">{error}</span>}
      <button className="primary" type="submit" disabled={busy}>
        {busy ? <LoaderCircle className="spin" size={16}/> : <Cloud size={16}/>}{titles[mode]}
      </button>
    </form>}
    {mode !== 'update' && <div className="account-links">
      <button disabled={busy} onClick={() => change(login ? 'register' : 'login')}>
        {login ? 'Crear cuenta' : 'Volver al inicio de sesión'}
      </button>
      {login && <button disabled={busy} onClick={() => change('reset')}>Olvidé mi contraseña</button>}
    </div>}
  </Dialog>
}
