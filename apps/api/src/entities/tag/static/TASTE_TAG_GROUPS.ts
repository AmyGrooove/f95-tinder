import { ETagGroup } from "../schemas/ETagGroup"

const TASTE_TAG_GROUPS: readonly ETagGroup[] = [
  ETagGroup.GENRE,
  ETagGroup.SUBGENRE,
  ETagGroup.KEYWORD,
  ETagGroup.FORMAT,
  ETagGroup.STYLE,
  ETagGroup.GAME_MODE,
  ETagGroup.GAME_MECHANIC,
  ETagGroup.PERSPECTIVE,
  ETagGroup.DURATION,
  ETagGroup.EPISODE_DURATION,
  ETagGroup.MAIN_STORY_DURATION,
  ETagGroup.FULL_COMPLETION_DURATION,
]

export { TASTE_TAG_GROUPS }
