export interface Point {
  x: number
  y: number
}
export const project = ({ x, y }: Point): Point => ({ x: (x - y) * 48, y: (x + y) * 24 })
export const unproject = ({ x, y }: Point): Point => ({ x: y / 48 + x / 96, y: y / 48 - x / 96 })
export const depth = ({ x, y }: Point) => x + y
export const key = ({ x, y }: Point) => x + ',' + y
export const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
