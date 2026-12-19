// SPDX-License-Identifier: GPL-3.0-or-later
import {loadPlanner} from './worker.js?v=lab22'
import {serve} from './end/jobs.js?v=22'
self.onmessage=({data})=>receive(data)
const receive=serve(m=>postMessage(m),loadPlanner)
