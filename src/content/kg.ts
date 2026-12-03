// Кыргызские переводы разделов. Грузятся отдельным файлом, только когда выбран KG.
import { SITUATIONS_YOUNG_KG } from './situations-young.kg'
import { SITUATIONS_OLDER_KG } from './situations-older.kg'
export { MILESTONES_KG, READY_AT_18_KG } from './milestones.kg'
export { GUIDES_KG, SAFETY_KIT_KG } from './guides.kg'
export const SITUATIONS_KG = { ...SITUATIONS_YOUNG_KG, ...SITUATIONS_OLDER_KG }
