import { useLanguage } from '../../app/language'
import { scenes } from '../../app/scenes'
import type { Design } from './stamp'
const codes = ['coffee', 'apartment', 'job', 'neighbour', 'streetcar', 'counter']
const inks = ['#9a4520', '#306044', '#59358a', '#845318', '#28567a', '#963e63']
const paths = {
  first:
    'M12 20Q14 11 26 12L82 11Q94 12 94 25L93 55Q91 66 79 65L47 66L26 82L28 65Q13 65 12 54ZM32 35V45M42 29V50M53 21V56M64 33V46M74 29V51',
  repeat:
    'M18 40Q31 5 67 16Q84 21 88 40M74 34L89 42L95 25M91 53Q78 91 39 79Q24 75 18 56M12 71L17 54L33 62M45 31L69 47L45 62Z',
  five: 'M21 68L12 47Q10 37 20 40L32 51L25 21Q26 11 34 18L44 40L42 10Q46 1 52 12L56 38L61 12Q68 4 70 17L68 42L79 25Q89 21 86 34L78 65Q66 88 41 83ZM36 53Q54 47 58 66',
  free: 'M40 22Q40 7 54 7Q68 7 68 23L67 46Q65 59 54 59Q40 59 40 45ZM28 41Q27 72 54 72Q80 71 80 40M54 72V86M40 87H69M41 25H50M41 35H51M17 21L24 29M86 27L94 18',
}

export function useStampDesigns(latestTopic?: string | null): Design[] {
  const { ui, translate } = useLanguage()
  const fallback = latestTopic ?? scenes[0][0] + ' · ' + scenes[0][1]
  return [
    {
      code: 'first',
      title: ui.stampFirst,
      rule: ui.firstRule,
      topic: fallback,
      path: paths.first,
      ink: '#64409d',
      paper: '#e8defb',
    },
    ...scenes.map(([name, goal, , paper, path], i) => ({
      code: codes[i],
      title: translate(name),
      rule: ui.sceneRule.replace('{topic}', translate(name)),
      topic: name + ' · ' + goal,
      path,
      ink: inks[i],
      paper,
    })),
    {
      code: 'free',
      title: ui.stampFree,
      rule: ui.freeRule,
      topic: 'Free speech',
      path: paths.free,
      ink: '#2c635f',
      paper: '#cbeee7',
    },
    {
      code: 'repeat',
      title: ui.stampRepeat,
      rule: ui.repeatRule,
      topic: fallback,
      path: paths.repeat,
      ink: '#994e34',
      paper: '#ffdcca',
    },
    {
      code: 'five',
      title: ui.stampFive,
      rule: ui.fiveRule,
      topic: fallback,
      path: paths.five,
      ink: '#394e96',
      paper: '#dce6ff',
    },
  ]
}
