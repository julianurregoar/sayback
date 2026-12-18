import 'reflect-metadata'
import {
  HttpException,
  Module,
  Controller,
  Get,
  Post,
  Headers,
  Body,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { RequestHandler, ErrorRequestHandler } from 'express'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { requestLimits } from './limits.js'
import helmet from 'helmet'

const guard: RequestHandler = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'POST') {
    if (!req.is('application/json')) return res.sendStatus(415)
    const token = req.headers.authorization
    if (!token || token.length > 8192 || !/^Bearer [A-Za-z0-9._~-]+$/.test(token))
      return res.sendStatus(401)
  }
  next()
}

// Parser exceptions can include the request body. Never forward them to logs or clients.
const parseError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(new Error('Request parsing failed'))
  const status = error.status === 413 || error.status === 415 ? error.status : 400
  res.sendStatus(status)
}

export async function createApp(
  identity: (token: string) => Promise<string | undefined>,
  execute: (owner: string, body: unknown) => Promise<unknown>,
) {
  const limits = requestLimits()
  @Controller('graphql')
  class Coach {
    @Post() async run(@Headers('authorization') token: string, @Body() body: unknown) {
      if (!limits.verify()) throw new HttpException('Too many requests', 429)
      const owner = await identity(token).catch(() => {
        throw new ServiceUnavailableException()
      })
      if (!owner) throw new UnauthorizedException()
      if (!limits.run(owner)) throw new HttpException('Too many requests', 429)
      return execute(owner, body)
    }
    @Get() health() {
      return { status: 'online' }
    }
  }
  @Module({ controllers: [Coach] })
  class App {}
  const app = await NestFactory.create<NestExpressApplication>(App, { bodyParser: false })
  app.use(helmet({ frameguard: { action: 'deny' } }))
  app.use(guard)
  app.useBodyParser('json', { limit: '100kb', inflate: false })
  app.use(parseError)
  return app
}
