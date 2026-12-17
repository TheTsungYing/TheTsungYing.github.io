import type { ProjectImage } from '../../data'

/**
 * 展示舞台上的縮圖。展示程式載入並畫出第一個畫面之前、沒有 JS 或載入失敗時，
 * 舞台上顯示這張取自展示實際畫面的圖，見 projects.css 的 `.stage-thumb`。
 */
export function ProjectThumb({ image }: { readonly image?: ProjectImage }) {
  if (image === undefined) return null
  return (
    <img
      className="stage-thumb"
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      loading="lazy"
      decoding="async"
    />
  )
}
