import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Cloud, LoaderCircle, LogIn, LogOut } from 'lucide-react'
import { cloud, redirectTo } from './cloud.js'
import { Dialog } from './ui.jsx'
import './account.css'

const Logout = createContext(null)
const sentMessage = 'Revisa tu correo. Si la solicitud procede, recibirás un enlace para abrir en este navegador.'
const taken = 'Ese nombre de usuario ya está ocupado. Elige otro.'

async function available(username) {
  const { data, error } = await cloud.rpc('username_available', { candidate: username })
  if (error || typeof data !== 'boolean') throw new Error('Username check failed')
  return data
}

export function Session({ children }) {
  const [user, setUser] = useState(cloud ? undefined : null)
  const [warning, setWarning] = useState('')
  const sessionId = useRef(0)
  async function logout() {
    const current = sessionId.current
    try {
      const { error } = await cloud.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      if (current === sessionId.current) setWarning('No se pudo confirmar la revocación en el servidor.')
    }
  }
  const [recovery, setRecovery] = useState(false)
  useEffect(() => {
    if (!cloud) return
    const { data } = cloud.auth.onAuthStateChange((event, session) => {
      if (session) {
        sessionId.current++
        setWarning('')
      }
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (!session) setRecovery(false)
      setUser(session?.user || null)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (user === undefined) return <div className="loading" role="status">Comprobando sesión…</div>
  if (recovery) return <AccountDialog initial="update" close={() => setRecovery(false)}/>
  return <Logout.Provider value={logout}>
    {warning && <div className="sync-banner" role="alert">
      {user ? 'La sesión sigue abierta en este navegador.' : 'Sesión cerrada en este navegador.'} {warning}
      <button onClick={() => setWarning('')}>Cerrar aviso</button>
    </div>}
    {children(user)}
  </Logout.Provider>
}

export function AccountButton({ user, login }) {
  const logout = useContext(Logout)
  if (!cloud) return null
  if (!user) return <button onClick={login}><LogIn/>Iniciar sesión</button>
  return <button onClick={logout}><LogOut/>Cerrar sesión</button>
}

const titles = {
  login: 'Iniciar sesión', register: 'Crear cuenta', reset: 'Enviar enlace', update: 'Cambiar contraseña',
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
      if (register) {
        const username = fields.get('username')
        if (!await available(username)) return setError(taken)
        response = await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { username } } })
        // Two registrations can pass the initial check before either transaction commits.
        if (response.error?.status >= 500 && !await available(username)) return setError(taken)
      }
      if (mode === 'reset') response = await auth.resetPasswordForEmail(email, { redirectTo })
      if (mode === 'update') response = await auth.updateUser({ password })
      if (response.error) throw response.error
      if (mode === 'reset' || (register && !response.data.session)) {
        setSent(sentMessage)
      } else close()
    } catch (reason) {
      if (reason.status === 429) setError('Demasiados intentos. Espera unos minutos antes de volver a intentarlo.')
      else if (login) setError('No se pudo iniciar sesión. Revisa el correo y la contraseña y comprueba que hayas confirmado la cuenta.')
      else if (reason.code === 'weak_password') setError('Elige una contraseña más segura.')
      else if (reason.code === 'email_address_not_authorized' || /error sending (confirmation|recovery) email/i.test(reason.message)) {
        setError('No se pudo enviar el correo. Inténtalo más tarde o contacta con soporte.')
      } else if ((register || mode === 'reset') && reason.status >= 400 && reason.status < 500) setSent(sentMessage)
      else setError('No se pudo completar la solicitud. Comprueba los datos y la conexión.')
    } finally { setBusy(false) }
  }
  return <Dialog title={titles[mode]} className="account edit-dialog" close={close}>
    {sent ? <p role="status">{sent}</p> : <form onSubmit={submit}>
      {(login || register) && <p>Guarda tu biblioteca y tu perfil en la nube para acceder desde otros dispositivos.</p>}
      {register && <label>Nombre de usuario
        <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
          required pattern="[A-Za-z0-9_]{3,24}" maxLength={24} aria-describedby="username-help"/>
        <small id="username-help">De 3 a 24 caracteres. Usa letras de la A a la Z, números o guion bajo.</small>
      </label>}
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
