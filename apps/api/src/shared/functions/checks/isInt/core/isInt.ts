const isInt = (value: unknown): value is number => {
  return Number.isInteger(value)
}

export { isInt }
