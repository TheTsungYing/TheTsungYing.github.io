import type { ProjectImage } from '../../data'

/** 專案列上的展示縮圖。展開後由實際的展示取代，見 projects.css 的 `.scan-thumb`。 */
export function ProjectThumb({ image }: { readonly image?: ProjectImage }) {
  if (image === undefined) return null
  return (
    <span className="scan-thumb">
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
      />
    </span>
  )
}
