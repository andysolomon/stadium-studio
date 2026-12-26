import {Effect,Layer} from 'effect'
import {AtomRegistry} from 'effect/reactivity'
import {BrowserHost} from 'effect/ui/html'
import {App} from './app/App'
import {registry} from './app/registry'
import {runtime} from './app/runtime'
import {session} from './app/session'
import './ui/base.css'
import './ui/workspace.css'
import './ui/inspector.css'
import './ui/view.css'
import './ui/tour.css'
import './ui/visit.css'
import './ui/drawings.css'
import './ui/dialogs.css'

const app=BrowserHost.mount(App,{},document.getElementById('root')!).pipe(Layer.provide(Layer.succeed(AtomRegistry.AtomRegistry,registry)))
runtime.runFork(Effect.scoped(Effect.andThen(session,Layer.launch(app))))
