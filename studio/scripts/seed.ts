import fs from 'node:fs'
import path from 'node:path'
import {getCliClient} from 'sanity/cli'

type SeedProduct = {
  id: string
  name: string
  images: string[]
  photoWidth: number
  photoHeight: number
  price: string
  brands: string[]
  angledTop?: string
  angledSide?: string
  nameGap?: number
}

const products: SeedProduct[] = [
  {
    id: 'passport-holder',
    name: 'Passport Holder',
    images: ['Passport Holder1.png'],
    photoWidth: 164,
    photoHeight: 220,
    price: 'Sold Out',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'card-holder',
    name: 'Card Holder',
    images: ['Card Holder1.png', 'Card Holder2.png', 'Card Holder3.png'],
    photoWidth: 300,
    photoHeight: 224,
    price: '₩22,000',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'history-book',
    name: '40 Years Design History Book',
    images: ['40 Years Design History Book.png'],
    photoWidth: 236,
    photoHeight: 280,
    price: 'Free',
    brands: ['FURSYS GROUP'],
    angledTop: '40 Years Design',
    angledSide: 'History Book',
  },
  {
    id: 'diary-26',
    name: "26' diary set",
    images: ["26' diary set.png"],
    photoWidth: 224,
    photoHeight: 270,
    price: 'Sold Out',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'diary-27',
    name: "27' diary set",
    images: ["27' diary Set.png"],
    photoWidth: 219,
    photoHeight: 290,
    price: '₩23,000',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'room-spray',
    name: 'Room Spray',
    images: ['Room Spray.png'],
    photoWidth: 159,
    photoHeight: 220,
    price: '₩18,000',
    brands: ['SIDIZ'],
  },
  {
    id: 'paper-bag',
    name: 'SIDIZ Paper Bag',
    images: ['SIDIZ paper bag.png'],
    photoWidth: 162,
    photoHeight: 220,
    price: 'Free',
    brands: ['SIDIZ'],
    nameGap: 12,
  },
  {
    id: 'labtop-pouch',
    name: 'Labtop Pouch',
    images: ['Labtop Pouch.png'],
    photoWidth: 250,
    photoHeight: 251,
    price: '₩35,000',
    brands: ['DESKER'],
  },
  {
    id: 'cleaning-set',
    name: 'Cleaning Set',
    images: ['Cleaning Set.png'],
    photoWidth: 220,
    photoHeight: 206,
    price: 'Sold Out',
    brands: ['LETUS'],
  },
  {
    id: 'diffuser',
    name: 'Diffuser',
    images: ['Diffuser.png'],
    photoWidth: 197,
    photoHeight: 220,
    price: '₩40,000',
    brands: ['SLOU BED'],
  },
  {
    id: 'trend-report',
    name: 'Trend Report',
    images: ['Trend Report.png'],
    photoWidth: 220,
    photoHeight: 169,
    price: 'Free',
    brands: ['Purplesix studio'],
  },
  {
    id: 'leather-tray',
    name: 'Leather Tray',
    images: ['Leather Tray.png'],
    photoWidth: 220,
    photoHeight: 211,
    price: '₩12,000',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'diary-27-single',
    name: "27' diary",
    images: ["27' diary.png"],
    photoWidth: 208,
    photoHeight: 310,
    price: '₩9,000',
    brands: ['FURSYS GROUP'],
  },
  {
    id: 'passport-holder-27',
    name: "27' Passport Holder",
    images: ["27' Passport Holder.png"],
    photoWidth: 310,
    photoHeight: 165,
    price: '₩20,000',
    brands: ['FURSYS GROUP'],
  },
]

function priceFields(price: string) {
  if (price === 'Sold Out') return {priceKind: 'soldout'}
  if (price === 'Free') return {priceKind: 'free'}
  const amount = Number(price.replace(/[^\d]/g, ''))
  return {priceKind: 'won', priceAmount: amount}
}

const client = getCliClient({apiVersion: '2024-01-01'})
const imageDir = path.resolve(process.cwd(), '../images/products')

async function uploadImage(filename: string) {
  const filePath = path.join(imageDir, filename)
  if (!fs.existsSync(filePath)) throw new Error(`사진 파일이 없습니다: ${filename}`)
  const asset = await client.assets.upload('image', fs.createReadStream(filePath), {filename})
  return {
    _type: 'image',
    _key: asset._id.replace(/[^a-zA-Z0-9]/g, ''),
    asset: {_type: 'reference', _ref: asset._id},
  }
}

async function seed() {
  for (const product of products) {
    const id = `product-${product.id}`
    const existing = await client.fetch<string | null>('*[_id == $id][0]._id', {id})
    if (existing) {
      console.log(`이미 있음: ${product.name}`)
      continue
    }
    const images = []
    for (const filename of product.images) images.push(await uploadImage(filename))
    await client.createOrReplace({
      _id: id,
      _type: 'product',
      name: product.name,
      images,
      brands: product.brands,
      description: '',
      stock: '',
      manager: '',
      displayWidth: product.photoWidth,
      displayHeight: product.photoHeight,
      ...(product.angledTop ? {angledTop: product.angledTop, angledSide: product.angledSide} : {}),
      ...(product.nameGap ? {nameGap: product.nameGap} : {}),
      ...priceFields(product.price),
    })
    console.log(`추가함: ${product.name}`)
  }
}

seed().catch((error) => {
  console.error(error)
  process.exit(1)
})
