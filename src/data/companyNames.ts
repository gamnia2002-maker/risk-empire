import type { Industry } from '../engine/types'

function pairs(rows: string) {
  return rows.trim().split(/\s+/).map(row => {
    const [zh, en] = row.split('/') as [string, string]
    return { zh, en: en.replaceAll('_', ' ') }
  })
}

export const brands = pairs(`
奧斐澤/Ophizel 洛維汐/Lovessia 艾諾芮/Aenoriel 維瑟嵐/Vesseran
芙萊珞/Freloro 希珀嵐/Siporan 澤凡緹/Zephanti 諾蕾汐/Nolessia
凱彌澤/Kaimizel 塔洛芙/Talovra 伊凡璃/Ivanli 莫緹珞/Motiro
芮瑟恩/Raisern 索緹亞/Sothiya 莉洛斐/Lilophei 珂維芮/Kovirel
洛緹澤/Lotizel 費芮嵐/Ferilan 歐彌汐/Omisia 藍斐珞/Lanphiro
安珞緹/Anloti 芙諾澤/Funozel 亞彌朵/Yamidor 凡瑟璃/Vanseli
希洛芮/Silorei 摩芮汐/Morisia 艾緹澤/Aetizel 凱瑟珞/Kaesero
黎芬芮/Lifenri 嵐諾斐/Lanophe 伊珞汐/Ilossia 諾凡澤/Novanzel
蒂瑟嵐/Tiseran 薇洛璃/Vilori 芮珂恩/Reikon 芙彌雅/Fumiya
澤珞芙/Zelovra 朵諾芮/Donorei 琦瑟汐/Kisesia 斐凡嵐/Fevanra
歐璃珞/Oriloro 索彌澤/Somizel 亞維芙/Yavifra 安芮緹/Anretti
米珞嵐/Miloran 伊諾斐/Inophe 芮凡朵/Reivando 珂彌汐/Komisia
蕾瑟澤/Leserzel 芬洛緹/Finloti 薇彌珞/Vimiro 塔芮汐/Taresia
希諾嵐/Sinoran 斐珞芮/Feilorei 黎瑟芙/Lisevra 奧緹璃/Otilia
凡彌恩/Vanmien 凱珞汐/Kailosia 諾維朵/Novidor 米瑟斐/Misephe
歐芮珞/Oreilo 芙珂嵐/Fukoran 艾彌澤/Aemizel 藍洛緹/Lanloti
珂瑟璃/Koseli 蕾諾芙/Lenovra 索維嵐/Soviran 安緹汐/Antisia
蒂洛澤/Tilozel 朵凡芮/Dovanri 薇諾珞/Vinoro 芬彌璃/Finmili
伊斐嵐/Ipheran 澤瑟芮/Zeserei 洛珂緹/Lokoti 亞諾汐/Yanosia
米凡珞/Mivanro 塔維澤/Tavizel 黎諾朵/Linodor 芮緹芙/Reitivra
斐瑟恩/Feisern 珂洛嵐/Koloran 薇凡汐/Vivansia 奧諾璃/Onorli
`)

export const identifiers = {
  semiconductor: pairs('晶圓/Wafers 微晶/Microchips 晶材/Crystal_Materials 晶片/Chips 光刻/Lithography 封裝/Packaging 矽材/Silicon 微電路/Microcircuits 晶測/Chip_Testing 光罩/Photomasks 積體電路/Integrated_Circuits'),
  logistics: pairs('海運/Shipping 倉儲/Warehousing 航運/Marine 貨運/Freight 配送/Delivery 聯運/Intermodal 冷鏈/Cold_Chain 港務/Ports 物流/Logistics 運輸/Transport 貨櫃/Containers'),
  renewables: pairs('光電/Photonics 風電/Wind_Power 儲能/Storage 太陽能/Solar 綠能/Green_Power 地熱/Geothermal 水力/Hydropower 風場/Wind_Farms 潮汐能/Tidal_Power 電網/Grids 生質能/Bioenergy'),
  manufacturing: pairs('精工/Precision 機械/Machinery 鑄造/Casting 鋼構/Steelworks 模具/Tooling 製造/Manufacturing 材料/Materials 零件/Components 金屬/Metals 紡織/Textiles 自動化/Automation'),
} satisfies Record<Industry, ReturnType<typeof pairs>>

export const suffixes = pairs('股份有限公司/Co.,_Ltd. 科技股份有限公司/Tech_Co.,_Ltd. 實業股份有限公司/Industries_Co.,_Ltd.')
