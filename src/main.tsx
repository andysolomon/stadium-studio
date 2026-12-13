import {createRoot} from 'react-dom/client'
import {App} from './app/App'
import {initialLoad} from './storage/library'
import './ui/base.css'
import './ui/workspace.css'
import './ui/inspector.css'
import './ui/view.css'
import './ui/tour.css'
const root=createRoot(document.getElementById('root')!)
void initialLoad().then(()=>root.render(<App/>))
import './ui/drawings.css'
import './ui/dialogs.css'
