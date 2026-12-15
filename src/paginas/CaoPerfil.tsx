import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Cao, Objetivo } from '../lib/tipos'
import { formatarData, idade } from '../lib/datas'
import { Carregando, Erro, FotoCao, LinkBotao, traduzirErro } from '../componentes/Comuns'
import { SecaoSaude } from '../componentes/Saude'
import { ultimoPeso, type RegistoSaude } from '../lib/saude'
import { IcEditar, IcVoltar } from '../componentes/Icones'

export default function CaoPerfil() {
  const { id } = useParams()
  const [cao, setCao] = useState<Cao | null>(null)
  const [objetivos, setObjetivos] = useState<Objetivo[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [peso, setPeso] = useState<{ peso: number; data: string } | null>(null)
  const [versaoPeso, setVersaoPeso] = useState(0)

  useEffect(() => {
    supabase.from('caes').select('*').eq('id', id!).single().then(({ data, error }) => {
      if (error) setErro(traduzirErro(error))
      setCao(data)
    })
    supabase.from('objetivos').select('*').eq('cao_id', id!).eq('estado', 'ativo').order('data_alvo', { nullsFirst: false }).then(({ data }) => setObjetivos(data ?? []))
  }, [id])
  useEffect(() => {
    supabase.from('saude_registos').select('*').eq('cao_id', id!).not('peso', 'is', null).order('data', { ascending: false }).limit(5)
      .then(({ data }) => setPeso(ultimoPeso((data as RegistoSaude[]) ?? [])))
  }, [id, versaoPeso])

  if (erro) return <div className="pagina"><Erro mensagem={erro} /></div>
  if (!cao) return <div className="pagina"><Carregando /></div>

  const dados = [
    ['Raça', cao.raca],
    ['Nascimento', cao.data_nascimento ? `${formatarData(cao.data_nascimento)} (${idade(cao.data_nascimento)})` : null],
    ['Grau', cao.grau_competicao],
    ['Categoria', cao.categoria_competicao],
    ['Altura', cao.altura_cm ? `${String(cao.altura_cm).replace('.', ',')} cm` : null],
    ['Último peso', peso ? `${String(peso.peso).replace('.', ',')} kg (${formatarData(peso.data).slice(0, 5)})` : null],
  ].filter(([, v]) => v)

  return (
    <div className="pagina">
      <Link to="/" className="voltar"><IcVoltar tamanho={18} /> A Team</Link>
      <div className="perfil-topo cartao" style={{ borderTopColor: cao.cor_calendario }}>
        <FotoCao caminho={cao.foto_caminho} nome={cao.nome} tamanho={140} />
        <div className="perfil-info">
          <h1 style={{ color: cao.cor_calendario }}>{cao.nome}</h1>
          {!cao.ativo && <span className="etiqueta cinza">Inativo</span>}
          <dl>
            {dados.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
          {cao.notas && <p className="notas">{cao.notas}</p>}
          <LinkBotao para={`/agility/${cao.id}/editar`} cor="secundario"><IcEditar tamanho={16} /> Editar perfil</LinkBotao>
        </div>
      </div>

      <SecaoSaude cao={cao} aoMudar={() => setVersaoPeso((v) => v + 1)} />

      <details className="secao objetivos-discretos">
        <summary>🎯 Objetivos ativos{objetivos.length > 0 ? ` (${objetivos.length})` : ''}</summary>
        {objetivos.length === 0 ? <p className="detalhe">Sem objetivos ativos para {cao.nome}.</p> : (
          <ul className="lista-objetivos">
            {objetivos.map((o) => (
              <li key={o.id} className="cartao objetivo"><strong>{o.titulo}</strong>{o.data_alvo && <span className="detalhe">até {formatarData(o.data_alvo)}</span>}</li>
            ))}
          </ul>
        )}
        <Link to={`/objetivos?novo=agility&cao=${cao.id}`} className="link">+ Novo objetivo</Link>
      </details>

    </div>
  )
}
