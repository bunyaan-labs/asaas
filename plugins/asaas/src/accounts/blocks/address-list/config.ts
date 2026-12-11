import type { Block } from 'payload'

export const AddressList: Block = {
  slug: 'addressList',
  imageURL: 'https://cloud.bunyaan.co.uk/address-list.png',
  labels: {
    singular: { en: 'Address List', ar: 'قائمة العناوين' },
    plural: { en: 'Address Lists', ar: 'قوائم العناوين' },
  },
  interfaceName: 'AddressListBlockType',
  admin: {
    group: 'Auth & Accounts',
  },
  fields: [],
}
