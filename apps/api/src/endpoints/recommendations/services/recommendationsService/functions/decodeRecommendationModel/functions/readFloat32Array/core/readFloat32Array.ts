const readFloat32Array = (buffer: Buffer) => {
  const size = Float32Array.BYTES_PER_ELEMENT
  return Float32Array.from({ length: buffer.length / size }, (_, index) =>
    buffer.readFloatLE(index * size),
  )
}

export { readFloat32Array }
