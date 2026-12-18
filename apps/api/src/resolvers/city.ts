import type { CityService } from '../services/city.js'
export function cityResolvers(owner: string, service: CityService) {
  return {
    collection: () => service.collection(owner),
    city: () => service.map(owner),
    checkIn: ({ input }: { input: unknown }) => service.checkIn(owner, input),
    removeVisit: ({ code }: { code: string }) => service.remove(owner, code),
  }
}
