import type { NextConfig } from 'next'
const config: NextConfig = {
  async rewrites(){
    return process.env.NODE_ENV==='development' ? [{source:'/graphql',destination:'http://127.0.0.1:4000/graphql'}] : []
  }
}
export default config
