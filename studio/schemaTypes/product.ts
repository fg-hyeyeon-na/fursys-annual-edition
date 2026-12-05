import {defineArrayMember, defineField, defineType} from 'sanity'

const brands = [
  'FURSYS GROUP',
  'FURSYS',
  'iloom',
  'SIDIZ',
  'DESKER',
  'SLOU BED',
  'Alloso',
  'Purplesix studio',
  'LETUS',
]

export const product = defineType({
  name: 'product',
  title: '제품',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: '제품명',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'images',
      title: '사진',
      type: 'array',
      description:
        '첫 번째 사진이 메인 화면에 나옵니다. 사진을 더 올리면 팝업에서 아래 점으로 넘길 수 있습니다.',
      of: [defineArrayMember({type: 'image'})],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'priceKind',
      title: '단가',
      type: 'string',
      initialValue: 'won',
      options: {
        list: [
          {title: '금액', value: 'won'},
          {title: 'Free', value: 'free'},
          {title: 'Sold Out', value: 'soldout'},
        ],
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'priceAmount',
      title: '금액',
      type: 'number',
      description: '숫자만 입력합니다. 예: 22000',
      hidden: ({document}) => document?.priceKind !== 'won',
      validation: (rule) =>
        rule.custom((value, context) => {
          if (context.document?.priceKind !== 'won') return true
          if (typeof value === 'number' && value >= 0) return true
          return '금액을 입력해 주세요'
        }),
    }),
    defineField({
      name: 'brands',
      title: '소속',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      options: {
        list: brands.map((brand) => ({title: brand, value: brand})),
      },
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'description',
      title: '설명',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'stock',
      title: '재고',
      type: 'string',
    }),
    defineField({
      name: 'manager',
      title: '담당',
      type: 'string',
    }),
    defineField({
      name: 'displayWidth',
      title: '화면 가로 크기',
      type: 'number',
      description: '비워 두면 기본 크기로 보입니다.',
    }),
    defineField({
      name: 'displayHeight',
      title: '화면 세로 크기',
      type: 'number',
      description: '비워 두면 사진 비율에 맞춥니다.',
    }),
    defineField({
      name: 'angledTop',
      title: '기울인 이름, 위쪽',
      type: 'string',
      description: '책처럼 이름을 사진 각도에 맞출 때만 입력합니다.',
    }),
    defineField({
      name: 'angledSide',
      title: '기울인 이름, 옆쪽',
      type: 'string',
    }),
    defineField({
      name: 'nameGap',
      title: '이름과 사진 간격',
      type: 'number',
      description: '비워 두면 4입니다. 글자가 사진에 붙어 보이면 숫자만 조금 키우세요.',
    }),
  ],
  preview: {
    select: {
      title: 'name',
      media: 'images.0',
      kind: 'priceKind',
      amount: 'priceAmount',
    },
    prepare({title, media, kind, amount}) {
      let subtitle = ''
      if (kind === 'won' && typeof amount === 'number') subtitle = `${amount.toLocaleString('en-US')}원`
      if (kind === 'free') subtitle = 'Free'
      if (kind === 'soldout') subtitle = 'Sold Out'
      return {title, media, subtitle}
    },
  },
})
