export interface CommentAuthor {
  id: string
  name: string
  avatar: string | null
}

export interface FlatTownComment {
  id: string
  text: string
  createdAt: Date | string
  parentId: string | null
  author: CommentAuthor
}

export interface TownCommentNode extends FlatTownComment {
  replies: TownCommentNode[]
}

export function buildTownCommentTree(comments: FlatTownComment[]): TownCommentNode[] {
  const nodes = comments.map((comment) => ({ ...comment, replies: [] as TownCommentNode[] }))
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const roots: TownCommentNode[] = []

  for (const node of nodes) {
    if (node.parentId) {
      const parent = byId.get(node.parentId)
      if (parent) {
        parent.replies.push(node)
        continue
      }
    }
    roots.push(node)
  }

  return roots
}
