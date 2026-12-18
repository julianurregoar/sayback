import { identity } from './auth.js'
import { execute } from './schema.js'
import { createApp } from './http.js'

async function boot() {
  const app = await createApp(identity, execute)
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0')
}
void boot()
