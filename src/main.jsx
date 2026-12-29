import React from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import '@fontsource-variable/inter'
import './styles.css'
import {Boundary} from './components/UI'
import App from './App'

createRoot(document.getElementById('root')).render(<Boundary><BrowserRouter><App/></BrowserRouter></Boundary>)

