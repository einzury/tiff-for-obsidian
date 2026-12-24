import {
	Plugin,
	TFile,
	Component,
	normalizePath,
	EventRef,
	App,
	Notice,
} from 'obsidian';
import {
	DEFAULT_SETTINGS,
	PluginSettings,
	SettingTab,
} from './settings';
import {
	EmbedRegistry,
	EmbedComponent, 
	EmbedContext,
    EmbedImageComponent,
	FileExtension,
    EmbedCreator,
} from '@obsidian-typings/obsidian-public-latest';
import * as UTIF from 'utif';
import * as UPNG from 'upng-js';


function tiff_to_png(tiff_data: ArrayBuffer) : ArrayBuffer {
    const ifds = UTIF.decode(tiff_data);
    if (!ifds[0]) throw new Error("No images found in TIFF file");

    UTIF.decodeImage(tiff_data, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]);

	let rgba_buffer = new Uint8Array(rgba.buffer).slice().buffer;
	let png = UPNG.encode([rgba_buffer], ifds[0].width, ifds[0].height, 0);
    return new Uint8Array(png).slice().buffer;
}

export default class TiffForObsidian extends Plugin {
	/** The current settings, loaded in {@link MyPlugin.onload}. */
	settings!: PluginSettings;
	old_embed_creator?: EmbedCreator;

	async onload() {
		await this.loadSettings();

		this.addSettingTab(new SettingTab(this.app, this));

		const tiffEmbedCreator = (context: EmbedContext, file: TFile, subpath?: string) : EmbedTiffComponent | null => {
			return new EmbedTiffComponent(context, this, file);
		}

		const embedRegistry = this.app.embedRegistry as EmbedRegistry; 
		if (embedRegistry.isExtensionRegistered("tiff")){
			this.old_embed_creator = embedRegistry.embedByExtension["tff"];
			embedRegistry.unregisterExtensions(["tiff", "tif"]);
		}
		embedRegistry.registerExtensions(["tiff", "tif"], tiffEmbedCreator);
		// embedRegistry.registerExtensions(["tiff.png", "tif.png"], tiffEmbedCreator);
	}

	/**
	 * Called when the plugin is disabled. Anything registered with the
	 * `register*` helpers is cleaned up automatically.
	 */
	onunload() {
		// this.app.embedRegistry.unregisterExtensions(["tiff.png", "tif.png"]);
		this.app.embedRegistry.unregisterExtensions(["tiff", "tif"]);
		if (this.old_embed_creator === undefined) return;
		this.app.embedRegistry.registerExtensions(["tiff", "tif"], this.old_embed_creator);
	}

	/**
	 * Loads the saved settings, filling in a default for every value that
	 * has not been saved yet.
	 */
	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<PluginSettings>,
		);
	}

	/** Saves the current settings to the plugin's `data.json`. */
	async saveSettings() {
		await this.saveData(this.settings);
	}
}

export class EmbedTiffComponent extends Component implements EmbedImageComponent{
	protected context: EmbedContext;
	protected plugin: TiffForObsidian;
	protected file: TFile;
	protected width?: number;
	protected height?: number;
	protected fileModify?: EventRef;

	public constructor(context: EmbedContext, plugin: TiffForObsidian, file: TFile) {
		super();
		this.context = context;
		this.file = file;
		this.plugin = plugin;

		this.fileModify = this.context.app.vault.on("modify", (f) => {
			if (f === this.file) {
				this.loadFile();
			}
		});
	}

	async loadFile(): Promise<void> {
		try {
			// const tiff_name = this.file.name.slice(0, -4)
			const tiff_name = this.file.name
			let output_dir = this.plugin.settings.output_dir;
			let path;
			if (output_dir === "") 
				path = await this.plugin.app.vault.getAvailablePathForAttachments(tiff_name, "png", null);
			else {
				path = normalizePath(output_dir+"/"+tiff_name+".png");
				this.plugin.app.vault.createFolder(normalizePath(output_dir));
			}
			
			let png_file: TFile | null = this.plugin.app.vault.getFileByPath(path);

			if (png_file === null || this.file.stat.mtime > png_file.stat.mtime) {
				const tiff_data = await this.plugin.app.vault.adapter.readBinary(this.file.path);
				const png_data = tiff_to_png(tiff_data);
				if (png_file !== null) await this.plugin.app.vault.delete(png_file);
				png_file = await this.plugin.app.vault.createBinary(path, png_data);
			}
			const PNGEmbedCreator = this.plugin.app.embedRegistry.embedByExtension["png"];
			const component = PNGEmbedCreator(this.context, png_file);
			await component.loadFile();
		} catch (error: Error | any) {
			console.error(error);
			new Notice(error.message);
		}
	}
}

// reference shit
