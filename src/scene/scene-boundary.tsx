import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  onError: () => void
}

/** Kalau file 3D gagal dimuat, halaman tetap jalan tanpa objek 3D. */
export class SceneBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
