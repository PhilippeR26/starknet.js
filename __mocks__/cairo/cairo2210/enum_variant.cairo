#[derive(Drop, Serde)]
pub enum Level {
    Low: u8,
    Medium: u8,
    High: u8,
}

// Each variant holds a type that has variants of its own.
#[derive(Drop, Serde)]
pub enum Action {
    Limit: Option<u8>,
    Report: Result<u8, u16>,
    Level: Level,
    NestedLimit: Option<Option<u8>>,
    NestedReport: Result<Result<u8, u16>, u32>,
}

#[starknet::interface]
pub trait IEnumVariant<TContractState> {
    fn echo(self: @TContractState, action: Action) -> Action;
}

#[starknet::contract]
pub mod EnumVariant {
    use super::Action;

    #[storage]
    struct Storage {}

    #[abi(embed_v0)]
    impl EnumVariantImpl of super::IEnumVariant<ContractState> {
        fn echo(self: @ContractState, action: Action) -> Action {
            action
        }
    }
}
