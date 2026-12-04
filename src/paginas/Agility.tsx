import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao, Epoca } from '../lib/tipos'
import { formatarData, hojeISO, idade } from '../lib/datas'
import { Carregando, Erro, FotoCao, LinkBotao, Vazio, traduzirErro } from '../componentes/Comuns'
import { IcDiario, IcMais, IcTrofeu } from '../componentes/Icones'

export default function Agility() {
  const [caes, setCaes] = useState<Cao[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [epocas, setEpocas] = useState<Epoca[] | null>(null)
  const hoje = hojeISO()

  useEffect(() => {
    supabase.from('epocas').select('*').order('inicio', { ascending: false }).then(({ data }) => setEpocas((data as Epoca[]) ?? []))
  }, [])

  useEffect(() => {
    supabase.from('caes').select('*').order('ativo', { ascending: false }).order('criado_em').then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCaes(data ?? [])
    })
  }, [])

  return (
    <div className="pagina">
      <div className="cabecalho-pagina">
        <h1 className="titulo-pagina cor-texto-agility">Agility</h1>
        {caes && caes.length > 0 && (
          <div className="acoes">
            <LinkBotao para="/agility/competicoes" cor="secundario"><IcTrofeu tamanho={18} /> Competições</LinkBotao>
            <LinkBotao para="/agility/diario" cor="secundario"><IcDiario tamanho={18} /> Diário de treinos</LinkBotao>
            <LinkBotao para="/agility/treino/novo?estado=realizado"><IcMais tamanho={18} /> Registar treino</LinkBotao>
          </div>
        )}
      </div>
      <p className="subtitulo">Os seus cães. Cada um terá o seu planeamento, diário, competições e evolução.</p>
      <Erro mensagem={erro} />
      {!caes ? <Carregando /> : caes.length === 0 ? (
        <Vazio titulo="Ainda não tem cães registados" texto="Comece por criar o perfil do Zybú e do Otto." acao={<LinkBotao para="/agility/novo"><IcMais tamanho={18} /> Criar o primeiro cão</LinkBotao>} />
      ) : (
        <div className="grelha-caes">
          {caes.map((c) => (
            <Link key={c.id} to={`/agility/${c.id}`} className={`cartao cartao-cao ${c.ativo ? '' : 'inativo'}`}>
              <FotoCao caminho={c.foto_caminho} nome={c.nome} tamanho={96} />
              <div>
                <h2 style={{ color: c.cor_calendario }}>{c.nome}</h2>
                <p className="detalhe">{[c.raca, idade(c.data_nascimento)].filter(Boolean).join(' · ') || 'Sem detalhes ainda'}</p>
                {c.grau_competicao && <span className="etiqueta">{c.grau_competicao}</span>}
                {c.categoria_competicao && <span className="etiqueta">{c.categoria_competicao}</span>}
                {!c.ativo && <span className="etiqueta cinza">Inativo</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
      {caes && caes.length > 0 && <Link to="/agility/novo" className="link">+ Acrescentar outro cão</Link>}

      {caes && caes.length > 0 && epocas && (
        <section className="secao">
          <h2>Épocas</h2>
          <p className="detalhe">Cada época junta todas as provas e treinos desse período, com os pontos de cada cão.</p>
          <div className="separadores-epocas">
            {epocas.map((e) => {
              const atual = e.inicio <= hoje && hoje <= e.fim
              return (
                <Link key={e.id} to={`/agility/epoca/${e.id}`} className={`separador-epoca ${atual ? 'atual' : ''}`}>
                  <strong>{e.nome}</strong>
                  <span className="detalhe">{formatarData(e.inicio)} a {formatarData(e.fim)}{atual ? ' · atual' : ''}</span>
                </Link>
              )
            })}
            <Link to="/agility/epoca/nova" className="separador-epoca nova"><IcMais tamanho={18} /> Nova época</Link>
          </div>
        </section>
      )}
    </div>
  )
}
