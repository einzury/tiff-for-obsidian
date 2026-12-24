import { App, PluginSettingTab, Setting } from 'obsidian';
import MyPlugin from './main';

/** The settings this plugin saves. */
export interface PluginSettings {
	/** An example text setting. */
	output_dir: string;
}

/** The value of each setting until the user changes it. */
export const DEFAULT_SETTINGS: PluginSettings = {
	output_dir: "",
};

/** The plugin's tab in the Obsidian settings window. */
export class SettingTab extends PluginSettingTab {
	plugin: MyPlugin;

	constructor(app: App, plugin: MyPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	/** Builds the tab's content each time the user opens it. */
	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('PNG Output Directory')
			.setDesc("Where the generated png files will be stored")
			.addText((text) =>
				text
					.setPlaceholder('Attachment Folder')
					.setValue(this.plugin.settings.output_dir)
					.onChange(async (value) => {
						this.plugin.settings.output_dir = value;
						await this.plugin.saveSettings();
					}),
			);
	}
}
