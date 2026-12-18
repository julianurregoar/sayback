import { z } from 'zod'

// Public meeting points. Keep the stamp codes aligned with the existing practice passport.
export const places = [
  { code: 'first', name: 'Nathan Phillips Square', lat: 43.6525, lng: -79.38361 },
  { code: 'coffee', name: 'Harbourfront Centre', lat: 43.638834, lng: -79.3818785 },
  { code: 'apartment', name: 'Berczy Park', lat: 43.647967, lng: -79.375209 },
  { code: 'job', name: 'Toronto Reference Library', lat: 43.671752, lng: -79.386697 },
  { code: 'neighbour', name: 'Toronto Music Garden', lat: 43.63694, lng: -79.39417 },
  { code: 'streetcar', name: 'Union Station', lat: 43.64444, lng: -79.38028 },
  { code: 'counter', name: 'St. Lawrence Market', lat: 43.64889, lng: -79.37167 },
  { code: 'free', name: 'CN Tower', lat: 43.642556, lng: -79.387083 },
  { code: 'repeat', name: 'Royal Ontario Museum', lat: 43.667679, lng: -79.394809 },
  { code: 'five', name: 'Grange Park', lat: 43.652336, lng: -79.392142 },
]
const radius = 100
const position = z.object({
  code: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().positive(),
  timestamp: z.number().finite(),
})
export interface CityRepository {
  progress(
    owner: string,
  ): Promise<{ streak: number; activeToday: boolean; collectedToday: boolean }>
  list(owner: string): Promise<string[]>
  add(owner: string, code: string): Promise<void>
  remove(owner: string, code: string): Promise<void>
}
const radians = (degrees: number) => (degrees * Math.PI) / 180
function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const h =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, h))) * 100) / 100
}
export class CityService {
  constructor(private readonly repo: CityRepository) {}
  async map(owner: string) {
    const earned = new Set(await this.repo.list(owner))
    return places.map((place) => ({ ...place, radius, visited: earned.has(place.code) }))
  }
  async collection(owner: string) {
    const [places, progress] = await Promise.all([this.map(owner), this.repo.progress(owner)])
    return { places, ...progress }
  }
  async checkIn(owner: string, input: unknown) {
    const reading = position.safeParse(input)
    if (!reading.success) return { status: 'INVALID' }
    const point = reading.data
    const target = places.find((p) => p.code === point.code)
    if (!target) return { status: 'INVALID' }
    const age = Date.now() - point.timestamp
    if (age > 60000 || age < -15000) return { status: 'STALE' }
    if (point.accuracy > 50) return { status: 'INACCURATE' }
    const meters = distance(target, point)
    if (meters > radius) return { status: 'FAR', meters: Math.ceil(meters) }
    await this.repo.add(owner, target.code)
    return { status: 'COLLECTED' }
  }
  async remove(owner: string, code: string) {
    if (!places.some((p) => p.code === code)) return false
    await this.repo.remove(owner, code)
    return true
  }
}
