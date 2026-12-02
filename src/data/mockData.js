export const moduleConfig = {
  accounts: {
    title: 'Contas de usuário', eyebrow: 'Administração', description: 'Gerencie os acessos e perfis do sistema.', addLabel: 'Nova conta', searchPlaceholder: 'Buscar por nome ou e-mail',
    columns: [{ key: 'name', label: 'Pessoa' }, { key: 'email', label: 'E-mail' }, { key: 'profile', label: 'Perfil' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome completo', required: true }, { key: 'email', label: 'E-mail', type: 'email', required: true }, { key: 'password', label: 'Senha inicial (mínimo 8 caracteres)', type: 'password', minLength: 8, required: true }, { key: 'password_confirmation', label: 'Confirmação da senha', type: 'password', minLength: 8, required: true }, { key: 'profile', label: 'Perfil', type: 'select', options: ['Porteiro'], required: true }, { key: 'status', label: 'Situação', type: 'select', options: ['Ativa', 'Inativa'] }],
  },
  blocks: {
    title: 'Blocos', eyebrow: 'Estrutura do condomínio', description: 'Organize os blocos e acompanhe suas unidades.', addLabel: 'Cadastrar bloco', searchPlaceholder: 'Buscar bloco ou endereço',
    columns: [{ key: 'name', label: 'Bloco' }, { key: 'address', label: 'Localização' }, { key: 'units', label: 'Unidades' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome do bloco', required: true }, { key: 'address', label: 'Localização' }, { key: 'description', label: 'Descrição', type: 'textarea' }, { key: 'units', label: 'Quantidade de unidades', type: 'number' }, { key: 'status', label: 'Situação', type: 'select', options: ['Ativo', 'Inativo'] }],
  },
  units: {
    title: 'Unidades', eyebrow: 'Estrutura do condomínio', description: 'Consulte apartamentos e seus vínculos atuais.', addLabel: 'Cadastrar unidade', searchPlaceholder: 'Buscar unidade, bloco ou morador',
    columns: [{ key: 'unit', label: 'Unidade' }, { key: 'block', label: 'Bloco' }, { key: 'resident', label: 'Morador responsável' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'unit', label: 'Número da unidade', required: true }, { key: 'block', label: 'Bloco', type: 'select', options: [], required: true }, { key: 'resident', label: 'Morador responsável' }, { key: 'status', label: 'Situação', type: 'select', options: ['Ocupada', 'Disponível', 'Inativa'] }],
  },
  employees: {
    title: 'Funcionários', eyebrow: 'Pessoas', description: 'Acompanhe a equipe e as funções do condomínio.', addLabel: 'Cadastrar funcionário', searchPlaceholder: 'Buscar funcionário ou função',
    columns: [{ key: 'name', label: 'Funcionário' }, { key: 'position', label: 'Função' }, { key: 'phone', label: 'Telefone' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome completo', required: true }, { key: 'email', label: 'E-mail', type: 'email', required: true }, { key: 'position', label: 'Cargo', required: true }, { key: 'phone', label: 'Telefone', type: 'tel' }, { key: 'password', label: 'Senha inicial (mínimo 8 caracteres)', type: 'password', minLength: 8, required: true }, { key: 'password_confirmation', label: 'Confirmação da senha', type: 'password', minLength: 8, required: true }, { key: 'status', label: 'Situação', type: 'select', options: ['Ativo', 'Inativo'] }],
  },
  residents: {
    title: 'Moradores', eyebrow: 'Pessoas', description: 'Cadastre moradores e mantenha seus dados atualizados.', addLabel: 'Cadastrar morador', searchPlaceholder: 'Buscar por nome, unidade ou CPF',
    columns: [{ key: 'name', label: 'Morador' }, { key: 'unit', label: 'Unidade' }, { key: 'cpf', label: 'CPF' }, { key: 'email', label: 'E-mail' }, { key: 'phone', label: 'Telefone' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome completo', required: true }, { key: 'cpf', label: 'CPF', placeholder: '000.000.000-00', required: true }, { key: 'unit', label: 'Unidade', type: 'select', options: [] }, { key: 'email', label: 'E-mail', type: 'email', required: true }, { key: 'password', label: 'Senha inicial (mínimo 8 caracteres)', type: 'password', minLength: 8, required: true }, { key: 'password_confirmation', label: 'Confirmação da senha', type: 'password', minLength: 8, required: true }, { key: 'phone', label: 'Telefone', type: 'tel' }, { key: 'status', label: 'Situação', type: 'select', options: ['Ativo', 'Inativo'] }],
  },
  spaces: {
    title: 'Espaços coletivos', eyebrow: 'Estrutura do condomínio', description: 'Mantenha os espaços disponíveis para uso dos moradores.', addLabel: 'Novo espaço', searchPlaceholder: 'Buscar espaço ou localização',
    columns: [{ key: 'name', label: 'Espaço' }, { key: 'capacity', label: 'Capacidade' }, { key: 'location', label: 'Localização' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome do espaço', required: true }, { key: 'description', label: 'Descrição', type: 'textarea' }, { key: 'capacity', label: 'Capacidade', type: 'number' }, { key: 'location', label: 'Localização' }, { key: 'status', label: 'Situação', type: 'select', options: ['Ativo', 'Inativo'] }],
  },
  reservations: {
    title: 'Reservas', eyebrow: 'Convivência', description: 'Consulte a agenda e a disponibilidade dos espaços comuns.', addLabel: 'Nova reserva', searchPlaceholder: 'Buscar por espaço ou morador',
    columns: [{ key: 'space', label: 'Espaço' }, { key: 'date', label: 'Data' }, { key: 'time', label: 'Horário' }, { key: 'resident', label: 'Morador' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'space', label: 'Espaço coletivo', type: 'select', options: [], required: true }, { key: 'date', label: 'Data', type: 'date', required: true }, { key: 'time', label: 'Horário', type: 'select', options: ['09:00 – 12:00', '13:00 – 17:00', '18:00 – 22:00'], required: true }, { key: 'resident', label: 'Morador', required: true }, { key: 'unit', label: 'Unidade', type: 'select', options: [] }, { key: 'status', label: 'Situação', type: 'select', options: ['Confirmada', 'Pendente'] }],
  },
  visitors: {
    title: 'Visitantes e prestadores', eyebrow: 'Portaria', description: 'Registre entradas e acompanhe quem ainda está no condomínio.', addLabel: 'Registrar entrada', searchPlaceholder: 'Buscar por nome, unidade ou situação',
    columns: [{ key: 'name', label: 'Visitante / prestador' }, { key: 'kind', label: 'Tipo' }, { key: 'unit', label: 'Unidade' }, { key: 'arrival', label: 'Entrada' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'name', label: 'Nome completo', required: true }, { key: 'kind', label: 'Tipo', type: 'select', options: ['Visitante', 'Prestador de serviço'] }, { key: 'unit', label: 'Unidade de destino', required: true }, { key: 'arrival', label: 'Data e horário da entrada' }, { key: 'status', label: 'Situação', type: 'select', options: ['Em andamento', 'Encerrada'] }],
  },
  packages: {
    title: 'Correspondências', eyebrow: 'Portaria', description: 'Registre recebimentos e acompanhe itens aguardando retirada.', addLabel: 'Registrar recebimento', searchPlaceholder: 'Buscar por unidade, morador ou item',
    columns: [{ key: 'item', label: 'Correspondência / encomenda' }, { key: 'unit', label: 'Unidade' }, { key: 'resident', label: 'Destinatário' }, { key: 'received', label: 'Recebida em' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'item', label: 'Descrição do item', required: true }, { key: 'unit', label: 'Unidade', required: true }, { key: 'resident', label: 'Destinatário' }, { key: 'received', label: 'Data de recebimento' }, { key: 'status', label: 'Situação', type: 'select', options: ['Aguardando retirada', 'Retirada'] }],
  },
  maintenance: {
    title: 'Manutenções', eyebrow: 'Operação', description: 'Registre ocorrências e acompanhe o andamento dos reparos.', addLabel: 'Abrir manutenção', searchPlaceholder: 'Buscar por título, local ou situação',
    columns: [{ key: 'title', label: 'Solicitação' }, { key: 'unit', label: 'Unidade' }, { key: 'location', label: 'Localização' }, { key: 'opened', label: 'Aberta em' }, { key: 'status', label: 'Situação' }],
    fields: [{ key: 'title', label: 'Título da manutenção', required: true }, { key: 'unit', label: 'Unidade relacionada', type: 'select', options: [] }, { key: 'location', label: 'Localização' }, { key: 'description', label: 'Descrição', type: 'textarea', required: true }, { key: 'opened', label: 'Data de abertura', type: 'date' }, { key: 'status', label: 'Situação', type: 'select', options: ['Aberta', 'Em andamento', 'Concluída'] }],
  },
  vehicles: {
    title: 'Meus veículos', eyebrow: 'Minha unidade', description: 'Mantenha os veículos associados à sua unidade atualizados.', addLabel: 'Cadastrar veículo', searchPlaceholder: 'Buscar por placa ou modelo',
    columns: [{ key: 'plate', label: 'Placa' }, { key: 'brand', label: 'Marca' }, { key: 'model', label: 'Modelo' }, { key: 'color', label: 'Cor' }, { key: 'unit', label: 'Unidade' }],
    fields: [{ key: 'plate', label: 'Placa', required: true }, { key: 'brand', label: 'Marca' }, { key: 'model', label: 'Modelo' }, { key: 'color', label: 'Cor' }, { key: 'unit', label: 'Unidade associada' }],
  },
};
