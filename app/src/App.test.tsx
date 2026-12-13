// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { it, expect } from 'vitest'
import App from './App'

it('mostra o nome da app', () => {
  render(<App />)
  expect(screen.getByText('Perfume Advisor')).toBeInTheDocument()
})
