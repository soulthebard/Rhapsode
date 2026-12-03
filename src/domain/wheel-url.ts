/**
 * The song wheel link that `{{wheel_link}}` writes. Rhapsode's own public wheel is the default. A manager can still save any
 * other http(s) address, including an external wheel such as GiraWheel, and that address is kept exactly as saved.
 */

/** Where the hosted standalone wheel is. Nothing is saved for it: no saved URL means this one. */
export const DEFAULT_WHEEL_URL = "https://soulthebard.github.io/Rhapsode/wheel/";

/**
 * Addresses that earlier builds supplied as the default, and so were saved as if the manager had chosen them. A saved value
 * that equals one of these exactly is dropped when the data is read, so it follows the default from then on. Any other
 * saved value is the manager's own choice and is never touched.
 */
export const RETIRED_DEFAULT_WHEEL_URLS: readonly string[] = [
  // The GiraWheel address that was the owner's wheel link before Rhapsode's own wheel became the default. Matched exactly: a
  // different GiraWheel selection, or anything else on that site, is the manager's own choice and is never changed.
  "https://girawheel.com/#w=zeJw1kk1v2zAMhv8KwUsvvuyaWz6WpJvTBHUGYxh2UCLaFiqTBiWlM4b994Fed5NE8uFLvvqND1x9qpBw9QOvA8FRNBE49pAHgmfuHGes8EtJGRycHGOF-xIjNBORh_VAzmOF54kY1jomrLB1qkEUpFsYp8CWcZE4TwONxVKaoo_wIKzwlUYab6RwHWjECk8zHET8bbZgk0XtsS73N3gtnOBcTM1Xogm-S1HYayD2CbZR0oIreYiUElOyPpcyTZSJ1GRJiZ6fshVCHd4sfSdMsBcLXwdSgrUSnPNACq2bjWA7-cae9F002hwvArVwT2ocEyyc8tKgKV1HGrg3cLAzcYYNuWSam_sco7OCkgPPC7oYGDZWsxBq6om9U4vWIedI0ErsTDw9xQgbgn1gE17LgyAwXJw6H5bRD-Lh4EYy1S-SoRHVGTpRqOURuP_Qu3PWTBYbtoPT-eaDnQ-UDWiOte5joPALjoW9kocm67-V2UK2g4uRuLf7UaJfzIOdvNvvOPs5JVr4z7B1tvEjxQk2JUMrNvF_MxYn9i5GeGYTSdCGPMCJYN27wPizwowr_DyFO7QDUcQKJ1zh5FKmiH_-Ai515DI",
];

export function isRetiredDefaultWheelUrl(saved: string, retired: readonly string[] = RETIRED_DEFAULT_WHEEL_URLS): boolean {
  return retired.includes(saved);
}

/** The address in use: the saved one, or the default when none is saved. */
export function effectiveWheelUrl(saved: string | undefined): string {
  return saved || DEFAULT_WHEEL_URL;
}
