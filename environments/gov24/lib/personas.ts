import personasJson from '@/data/personas.json'

export type Persona = {
  id: string
  name: string
  rrn: string
  birth: string
  phone: string
  address: {
    sido: string
    sigungu: string
    road: string
    detail: string
    zipcode: string
    since: string
  }
  household: {
    isHead: boolean
    구성사유: string
    구성일: string
    members: Array<{
      name: string
      relation: string
      rrn: string
      전입일: string
    }>
  }
  pastAddresses: Array<{ address: string; period: string; 변동사유: string }>
  병역: string
  qualifications: Record<string, boolean>
  currentBenefits: string[]
}

export const PERSONAS: Persona[] = personasJson as Persona[]

export function getPersona(id: string): Persona | undefined {
  return PERSONAS.find((p) => p.id === id)
}
