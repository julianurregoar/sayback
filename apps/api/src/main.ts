import { identity } from './auth.js'
import { execute } from './schema.js'
import 'reflect-metadata'
import {
  Module,
  Controller,
  Get,
  Post,
  Headers,
  Body,
  UnauthorizedException,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
@Controller('graphql')
class Coach {
  @Post() async run(
    @Headers('authorization') token: string,
    @Body() body: unknown,
  ) {
    const owner = await identity(token)
    if (!owner) throw new UnauthorizedException()
    return execute(owner, body)
  }
  @Get() health() {
    return { status: 'online' }
  }
}
@Module({ controllers: [Coach] })
class App {}
async function boot() {
  const app = await NestFactory.create(App)
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0')
}
void boot()
