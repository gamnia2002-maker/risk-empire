import { StrictMode, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { createInitialState } from '../engine/simulation'
import { OfficeCanvas } from './OfficeCanvas'
import type { OfficeScene } from './OfficeScene'

const ref = createRef<Pick<OfficeScene, 'syncState' | 'snapshot' | 'recenter'>>()
const root = document.getElementById('root')!
Object.assign(window, { officePreview: ref })
createRoot(root).render(
  <StrictMode>
    <OfficeCanvas
      ref={ref}
      state={createInitialState(1)}
      selectEmployee={(id) => {
        root.dataset.selected = id
      }}
      selectDepartment={(id) => {
        root.dataset.selected = id
      }}
    />
  </StrictMode>,
)
