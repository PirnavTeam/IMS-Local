import { useEffect, useState } from 'react'
import { resolveApiAssetUrl } from '../api/apiClient'
import './ProductIdentity.css'

function getInitials(value) {
  const words = String(value || 'Product')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (words.length === 0) {
    return 'P'
  }

  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}

export default function ProductIdentity({
  name,
  image,
  meta = '',
  size = 'md',
  className = '',
}) {
  const [hasImageError, setHasImageError] = useState(false)
  const displayName = String(name || 'Unnamed product').trim()
  const imageSrc = resolveApiAssetUrl(image)
  const showImage = imageSrc && !hasImageError

  useEffect(() => {
    setHasImageError(false)
  }, [imageSrc])

  return (
    <div className={`product-identity product-identity--${size} ${className}`.trim()}>
      {showImage ? (
        <img
          src={imageSrc}
          alt={displayName}
          className="product-identity__thumb"
          loading="lazy"
          onError={() => setHasImageError(true)}
        />
      ) : (
        <span className="product-identity__thumb product-identity__thumb--placeholder">
          {getInitials(displayName)}
        </span>
      )}

      <span className="product-identity__copy">
        <strong title={displayName}>{displayName}</strong>
        {meta ? <span title={String(meta)}>{meta}</span> : null}
      </span>
    </div>
  )
}
