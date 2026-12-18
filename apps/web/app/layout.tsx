import { LanguageProvider } from './language'
import './style.css'
import '@fontsource/instrument-serif'
import '@fontsource/instrument-serif/400-italic.css'
import { GeistSans } from 'geist/font/sans'
export const metadata = {
  title: 'SayBack · English conversation practice',
  description: 'Rehearse everyday English with a voice partner and Spanish coaching.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={GeistSans.className}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  )
}
